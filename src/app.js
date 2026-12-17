import 'bondage-club-mod-sdk';
import LZString from 'lz-string';
import { ID, VERSION } from './core/model.js';
import { createStore } from './core/store.js';
import { createAPI } from './core/api.js';
import { createScheduler } from './core/engine.js';
import { initI18n } from './core/i18n.js';
import { createOutput } from './features/output.js';
import { createMouth } from './features/mouth.js';
import { installSpeech } from './features/speech.js';
import { installEvents } from './integrations/events.js';
import { installSettings } from './ui/dom-settings.js';

export function start(namespace, host = globalThis) {
  host.LZString ??= LZString;
  const sdk = host.bcModSdk.registerMod({
    name: ID,
    fullName: ID,
    version: VERSION,
    repository: 'https://github.com/awdrrawd/BC-Responsive',
  });
  const store = createStore(host);
  const coordination = createAPI(namespace, store, host);
  const t = initI18n(host);
  namespace.refresh = () => coordination.refresh();
  let output, scheduler, mouth, events, ui, initializeTimer, monitorTimer, unsubscribe;
  let stopped = false;
  let account;
  let lastScreen;
  // Keep the stack in lastDiagnostic (String(error) drops it); console.warn still receives the original object.
  const describe = (value) =>
    value instanceof Error ? value.stack || `${value.name}: ${value.message}` : String(value);
  const report = (message, context) => {
    namespace.lastDiagnostic = context ? `${context}: ${describe(message)}` : describe(message);
    if (context) console.warn(ID, context, message);
    else console.warn(ID, message);
  };
  // A persistent fault in the 500 ms monitor must not print a warning twice a second.
  const MONITOR_REPEAT_MS = 30_000;
  const monitorSeen = new Map();
  const reportMonitor = (error) => {
    const key = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    const now = Date.now();
    const entry = monitorSeen.get(key);
    if (entry && now - entry.at < MONITOR_REPEAT_MS) {
      entry.suppressed++;
      return;
    }
    monitorSeen.set(key, { at: now, suppressed: 0 });
    report(error, entry?.suppressed ? `Monitor (repeated ${entry.suppressed + 1}x)` : 'Monitor');
  };
  function reset() {
    scheduler?.cancel();
    mouth?.clear();
    output?.clear();
  }
  namespace.stop = () => {
    stopped = true;
    clearTimeout(initializeTimer);
    clearInterval(monitorTimer);
    unsubscribe?.();
    reset();
    coordination.setReady(false);
    coordination.refresh();
    ui?.close();
  };
  const REQUIRED = [
    'PreferenceRegisterExtensionSetting',
    'ChatRoomRegisterMessageHandler',
    'CommonDrawAppearanceBuild',
    'ChatRoomSync',
    'ChatRoomAddCharacterToChatRoom',
    'ChatRoomSendChat',
    'ServerSend',
  ];
  const missingFunctions = () => REQUIRED.filter((k) => typeof host[k] !== 'function');
  const ready = () =>
    host.Player?.MemberNumber !== undefined &&
    !!host.Player.ExtensionSettings &&
    missingFunctions().length === 0;
  // An unreadable profile must not stop the plugin: keep it inert but still register the settings page.
  const loadStore = () => {
    try {
      store.load();
    } catch (error) {
      report(error, 'Settings could not be loaded; changes will not be saved');
    }
  };
  const waitStarted = Date.now();
  let waitReported = false;
  function initialize() {
    if (stopped) return;
    if (!ready()) {
      // Console only: say once what BC is still missing instead of waiting silently forever.
      const missing = missingFunctions();
      if (
        !waitReported &&
        Date.now() - waitStarted > 30_000 &&
        (missing.length || (host.Player?.MemberNumber !== undefined && !host.Player.ExtensionSettings))
      ) {
        waitReported = true;
        report(
          `Still waiting for BC: ${[...missing, ...(host.Player?.ExtensionSettings ? [] : ['Player.ExtensionSettings'])].join(', ')}`,
        );
      }
      initializeTimer = setTimeout(initialize, 500);
      return;
    }
    try {
      loadStore();
      account = host.Player.MemberNumber;
      installSpeech({
        sdk,
        store,
        host,
        enabled: () =>
          !stopped && store.loaded && store.data.settings.enabled && host.Player.MemberNumber === account,
      });
      output = createOutput({ store, host, owns: coordination.owns, report, sdk });
      mouth = createMouth({ sdk, owns: coordination.owns, host });
      const valid = (event) =>
        !stopped &&
        store.loaded &&
        store.data.settings.enabled &&
        (store.data.settings.reactions || store.data.settings.expressions) &&
        host.CurrentScreen === 'ChatRoom' &&
        host.Player.MemberNumber === account &&
        event.room === events.roomKey() &&
        !host.Player.GhostList?.includes(event.actor) &&
        (event.event === 'leave' || host.ChatRoomCharacter.some((c) => c.MemberNumber === event.actor));
      scheduler = createScheduler({
        active: () => store.active,
        valid,
        execute: output.execute,
        report,
        // Expressions and replies have separate switches.
        allowed: (step) => store.data.settings[step.type === 'expression' ? 'expressions' : 'reactions'],
      });
      events = installEvents({
        sdk,
        submit: (e) => {
          // ChatRoomSync already reset the old room's work before emitting join.
          if (e.kind === 'event' && e.event === 'join') lastScreen = host.CurrentScreen;
          return scheduler.submit(e);
        },
        mouth,
        reset,
        host,
        report,
      });
      ui = installSettings({ store, t, host });
      lastScreen = host.CurrentScreen;
      unsubscribe = store.subscribe(() => {
        reset();
        coordination.refresh();
      });
      coordination.setReady(store.loaded);
      coordination.refresh();
      // Detect an old LCE loading later, leaving the room, or switching accounts.
      monitorTimer = setInterval(() => {
        if (stopped) return;
        try {
          if (lastScreen !== host.CurrentScreen) {
            reset();
            lastScreen = host.CurrentScreen;
          }
          if (account !== host.Player?.MemberNumber) {
            reset();
            coordination.setReady(false);
            coordination.refresh();
            if (ready()) {
              loadStore();
              account = host.Player.MemberNumber;
              coordination.setReady(store.loaded);
            }
          }
          const before = namespace.getState().capabilities;
          coordination.refresh();
          if (before.mouth && !coordination.owns('mouth')) mouth.clear();
          if (before.expressions && !coordination.owns('expressions')) output.clear();
        } catch (error) {
          reportMonitor(error);
        }
      }, 500);
      console.info(`${ID} ${VERSION} ready`);
    } catch (error) {
      reset();
      coordination.setReady(false);
      coordination.refresh();
      report(error);
    }
  }
  initialize();
}
