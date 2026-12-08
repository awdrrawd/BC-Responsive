import test from 'node:test';
import assert from 'node:assert/strict';
import { createAPI } from '../src/core/api.js';
import { defaults } from '../src/core/model.js';
import { checkBCX } from '../src/integrations/bcx.js';

// Fail-closed catch blocks must keep their behaviour AND leave the real cause in the console.
function captureWarnings(fn) {
  const original = console.warn;
  const calls = [];
  console.warn = (...args) => calls.push(args);
  try {
    fn();
  } finally {
    console.warn = original;
  }
  return calls;
}

test('a throwing consumer still fails closed and its error is logged', () => {
  const data = defaults();
  data.settings.enabled = true;
  data.settings.mouth = true;
  const ns = {};
  const api = createAPI(ns, { data, active: data.personas[0] }, {});
  ns.refresh = api.refresh;
  api.setReady(true);
  const boom = new Error('consumer exploded');
  const warnings = captureWarnings(() => {
    ns.registerConsumer('other', () => {
      throw boom;
    });
  });
  assert.equal(ns.isActive('mouth'), false);
  assert.ok(warnings.some((args) => args.includes(boom) && args.some((a) => String(a).includes('"other"'))));
});

test('BCX preflight failure still blocks output and logs the underlying error', () => {
  const boom = new Error('bcx exploded');
  const host = {
    bcx: {
      getModApi: () => ({
        getRuleState: () => {
          throw boom;
        },
      }),
    },
  };
  let result;
  const warnings = captureWarnings(() => {
    result = checkBCX({ type: 'emote' }, true, host);
  });
  assert.deepEqual(result, { allowed: false, reason: 'BCX preflight failed' });
  assert.ok(warnings.some((args) => args.includes(boom)));
});
