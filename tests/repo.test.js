import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the Pages workflow publishes the exact path the production loader requests', () => {
  const loader = read('loader.user.js');
  const base = /const base = '([^']+)'/.exec(loader)?.[1];
  assert.ok(base, 'loader declares its base URL');
  const { pathname } = new URL(base);
  const sitePath = pathname.replace(/^\/BC-Responsive\//, '');
  const workflow = read('.github/workflows/static.yml');
  assert.ok(sitePath.endsWith('/main.js'), sitePath);
  assert.ok(
    workflow.includes(`_site/${sitePath.replace(/\/main\.js$/, '')}`),
    'static.yml must stage dist/ under the loader URL path, or installed loaders break',
  );
  assert.ok(workflow.includes('loader.user.js'), 'the loader is published so @updateURL works');
  assert.match(loader, /@updateURL\s+https:\/\/awdrrawd\.github\.io\/BC-Responsive\/loader\.user\.js/);
});

test('dependency licenses ship with the repo and are published with the site', () => {
  for (const file of ['licenses/LZString-MIT.txt']) assert.match(read(file), /^MIT License/, file);
  assert.ok(read('.github/workflows/static.yml').includes('_site/licenses'));
});
