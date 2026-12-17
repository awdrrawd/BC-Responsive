import { supportsRuleMembers } from './model.js';
export function matches(rule, event) {
  const t = rule.trigger;
  if (!rule.enabled || t.matchNone || t.kind !== event.kind) return false;
  if (supportsRuleMembers(t) && t.members?.length && !t.members.includes(event.actor)) return false;
  if (t.kind === 'activity') {
    // Exact selections from the action panel. `activities`/`groups` stay as their union for older versions.
    // An empty group means "any body part".
    if (t.pairs?.length) {
      if (!t.pairs.some((p) => p.activity === event.activity && (!p.group || p.group === event.group)))
        return false;
    } else {
      if (t.activities?.length && !t.activities.includes(event.activity)) return false;
      if (t.groups?.length && !t.groups.includes(event.group)) return false;
    }
  }
  if (
    t.kind === 'event' &&
    (t.event !== event.event ||
      (t.roomMode === 'named' &&
        !t.roomNames.some(
          (name) => name.toLocaleLowerCase() === String(event.roomName ?? '').toLocaleLowerCase(),
        )))
  )
    return false;
  if (t.kind === 'orgasm' && t.outcome !== 'Any' && t.outcome !== event.outcome) return false;
  const arousal = event.selfArousal;
  if (t.min !== undefined && (arousal ?? 0) < t.min) return false;
  if (t.max !== undefined && (arousal ?? 0) > t.max) return false;
  return true;
}
export function selectResponse(persona, event, random = Math.random, allowed = () => true) {
  const ownRoomEvent =
    event.kind === 'event' &&
    event.actor === event.self &&
    ['join', 'leave', 'slowLeave'].includes(event.event);
  if (
    !persona ||
    (!ownRoomEvent &&
      (persona.listMode === 'whitelist'
        ? !persona.whiteList.includes(event.actor)
        : persona.blackList.includes(event.actor)))
  )
    return null;
  const pool = persona.rules
    .filter((r) => matches(r, event))
    .flatMap((r) => r.choices.filter((c) => c.steps.some(allowed)).map((choice) => ({ rule: r, choice })));
  if (!pool.length) return null;
  const ordinary = pool.filter((x) => !x.choice.always);
  const draw = ordinary.length ? ordinary : pool;
  const selected = draw[Math.min(draw.length - 1, Math.floor(random() * draw.length))];
  const guaranteed = selected.rule.choices.find((c) => c.always && c !== selected.choice);
  const steps = selected.choice.steps.filter(allowed).map((s) => ({ ...s }));
  if (event.kind === 'activity') {
    const prefixes = persona.rules
      .filter((r) => matches(r, { ...event, kind: 'spicer' }))
      .flatMap((r) => r.choices.flatMap((c) => c.steps.filter((s) => s.type === 'chat')));
    if (prefixes.length) {
      const chat = steps.find((s) => s.type === 'chat');
      if (chat) chat.text = prefixes[Math.floor(random() * prefixes.length)].text + ' ' + chat.text;
    }
  }
  return {
    ...selected,
    steps,
    guaranteedSteps: guaranteed?.steps.filter(allowed).map((s) => ({ ...s })) ?? [],
  };
}
// A person who keeps entering and leaving must not be greeted every time.
export const VISITOR_COOLDOWN_MS = 15000;
export function createScheduler({
  active,
  execute,
  valid,
  now = Date.now,
  random = Math.random,
  setTimer = setTimeout,
  clearTimer = clearTimeout,
  report = console.warn,
  allowed,
}) {
  const timers = new Set();
  const actorCooldowns = new Map();
  let generation = 0;
  return {
    cancel() {
      generation++;
      timers.forEach(clearTimer);
      timers.clear();
      actorCooldowns.clear();
    },
    submit(event) {
      const p = active();
      if (!p || !valid(event)) return false;
      const time = now();
      const actorKey = `${event.room}|${event.actor}`;
      for (const [key, expires] of actorCooldowns) if (expires <= time) actorCooldowns.delete(key);
      const visitor = event.kind === 'event' && event.event === 'visitor';
      if (
        (event.kind === 'activity' || visitor) &&
        actorCooldowns.has(actorKey + (visitor ? '|visitor' : ''))
      )
        return false;
      const selected = selectResponse(p, event, random, allowed);
      if (!selected) return false;
      // Shared across rules for this person; other people and room events are independent.
      if (event.kind === 'activity') actorCooldowns.set(actorKey, time + 300);
      if (visitor) actorCooldowns.set(`${actorKey}|visitor`, time + VISITOR_COOLDOWN_MS);
      // The room and chat input disappear as soon as the leave hook returns.
      const leaving = event.kind === 'event' && event.event === 'leave';
      const token = generation;
      const run = () => {
        if (token !== generation || !valid(event)) return;
        const executeSteps = (steps) => {
          for (const step of steps) {
            if (token !== generation || !valid(event)) break;
            try {
              // Refresh at actual output time too, including delayed replies.
              if (event.kind === 'activity') actorCooldowns.set(actorKey, now() + 300);
              execute(step, event);
            } catch (error) {
              report(error);
            }
          }
        };
        if (selected.guaranteedSteps.length) {
          executeSteps(selected.guaranteedSteps);
          if (leaving) {
            executeSteps(selected.steps);
            return;
          }
          const timer = setTimer(() => {
            timers.delete(timer);
            executeSteps(selected.steps);
          }, 50);
          timers.add(timer);
        } else executeSteps(selected.steps);
      };
      if (selected.rule.delayMs && !leaving) {
        const timer = setTimer(() => {
          timers.delete(timer);
          run();
        }, selected.rule.delayMs);
        timers.add(timer);
      } else run();
      return true;
    },
  };
}
