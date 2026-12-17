import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, validateData } from '../src/core/model.js';
import { matches, selectResponse } from '../src/core/engine.js';
import { triggerPairs } from '../src/integrations/catalog.js';

test('old profiles keep the expression choice and get replies back', () => {
  for (const old of [false, true]) {
    const data = defaults();
    delete data.settings.expressions;
    data.settings.reactions = old;
    const { settings } = validateData(data);
    assert.equal(settings.reactions, true);
    assert.equal(settings.expressions, old);
  }
  const current = defaults();
  current.settings.reactions = false;
  assert.equal(validateData(current).settings.reactions, false);
});

test('replies and expression steps are filtered independently', () => {
  const persona = {
    listMode: 'blacklist',
    blackList: [],
    rules: [
      {
        enabled: true,
        trigger: { kind: 'activity' },
        choices: [{ steps: [{ type: 'chat', text: 'hi' }, { type: 'expression' }] }],
      },
    ],
  };
  const event = { kind: 'activity', actor: 2 };
  const types = (only) => selectResponse(persona, event, () => 0, only)?.steps.map((s) => s.type) ?? [];
  assert.deepEqual(
    types((s) => s.type !== 'expression'),
    ['chat'],
  );
  assert.deepEqual(
    types((s) => s.type === 'expression'),
    ['expression'],
  );
  assert.deepEqual(
    types(() => false),
    [],
  );
});

test('picked pairs match exactly and keep arousal limits', () => {
  const trigger = {
    kind: 'activity',
    activities: ['Pet', 'Slap'],
    groups: ['ItemHead', 'ItemButt'],
    pairs: [
      { activity: 'Pet', group: 'ItemHead' },
      { activity: 'Slap', group: 'ItemButt' },
    ],
    min: 50,
  };
  const rule = { enabled: true, trigger };
  const event = { kind: 'activity', activity: 'Pet', group: 'ItemHead', selfArousal: 60 };
  assert.equal(matches(rule, event), true);
  assert.equal(matches(rule, { ...event, group: 'ItemButt' }), false);
  assert.equal(matches(rule, { ...event, selfArousal: 10 }), false);
});

test('a saved trigger is shown as ticked actions, including unloaded ones', () => {
  const host = {
    ActivityFemale3DCG: [{ Name: 'Pet', Target: ['ItemHead', 'ItemArms'] }],
  };
  assert.deepEqual(triggerPairs({ activities: ['Pet', 'Mod_X'], groups: ['ItemHead'] }, host), [
    { group: 'ItemHead', activity: 'Pet' },
    { group: 'ItemHead', activity: 'Mod_X' },
  ]);
  assert.deepEqual(triggerPairs({ activities: [], groups: [] }, host), []);
  assert.deepEqual(triggerPairs({ matchNone: true, activities: ['Pet'] }, host), []);
});
