import test from 'node:test';
import assert from 'node:assert/strict';
import LZString from 'lz-string';
import { createStore } from '../src/core/store.js';
import { importPersonas } from '../src/core/import.js';
import { activitiesForGroup } from '../src/integrations/catalog.js';
import { ID } from '../src/core/model.js';

function quiet(fn) {
  const original = console.warn;
  const calls = [];
  console.warn = (...args) => calls.push(args);
  try {
    return { result: fn(), calls };
  } finally {
    console.warn = original;
  }
}

test('an index that became unreadable refuses the save and leaves stored personas untouched', () => {
  const sent = [];
  const host = {
    Player: { ExtensionSettings: {} },
    LZString,
    ServerSend: (message, payload) => sent.push(payload),
  };
  const store = createStore(host);
  store.load();
  store.update(() => {}); // first save creates the split layout
  const before = JSON.stringify(host.Player.ExtensionSettings[ID]);
  sent.length = 0;
  host.Player.ExtensionSettings[ID].Settings = 'not a valid index';
  const damaged = JSON.stringify(host.Player.ExtensionSettings[ID]);
  const { calls } = quiet(() => {
    assert.throws(
      () => store.update((d) => (d.settings.reactions = !d.settings.reactions)),
      (error) => /unreadable/.test(error.message) && error.cause !== undefined,
    );
  });
  assert.equal(JSON.stringify(host.Player.ExtensionSettings[ID]), damaged, 'nothing was overwritten');
  assert.notEqual(before, damaged);
  assert.deepEqual(sent, [], 'nothing was sent to the server');
  assert.ok(calls.length >= 1, 'the cause is logged');
});

test('an import that is neither JSON nor valid compressed data keeps the parse error as its cause', () => {
  assert.throws(
    () => importPersonas('{ broken json', LZString),
    (error) => error.message === 'Invalid import data' && error.cause instanceof SyntaxError,
  );
  const garbage = LZString.compressToBase64('{ not json');
  assert.throws(
    () => importPersonas(garbage, LZString),
    (error) => error.message === 'Invalid import data' && error.cause instanceof AggregateError,
  );
});

test('a throwing third-party prerequisite yields no rows, warns once and restores FocusGroup', () => {
  const target = { AssetFamily: 'Female3DCG', FocusGroup: { Name: 'old' } };
  const old = target.FocusGroup;
  const host = {
    ActivityAllowedForGroup() {
      throw new Error('third-party prerequisite exploded');
    },
  };
  const { result, calls } = quiet(() => [
    activitiesForGroup(target, 'ItemArms', host),
    activitiesForGroup(target, 'ItemArms', host),
  ]);
  assert.deepEqual(result, [[], []]);
  assert.equal(calls.length, 1, 'same group and message is reported once');
  assert.equal(target.FocusGroup, old);
});

test('a bug in our own label building is no longer swallowed with the prerequisite error', () => {
  const target = { AssetFamily: 'Female3DCG', FocusGroup: null };
  const host = { ActivityAllowedForGroup: () => [{ Name: 42 }] }; // numeric name: label code throws a TypeError
  assert.throws(() => activitiesForGroup(target, 'ItemArms', host), TypeError);
  assert.equal(target.FocusGroup, null);
});
