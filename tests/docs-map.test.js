import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scanTree, updateHtml, hasMarkers, checkDocs, run, HTML } from '../scripts/docs-map.mjs';

const page = (curated = '', generated = '') => `<script>
  const features = [
    ${curated}
    {
      branches: [
        // BEGIN GENERATED: folders (npm run docs:map)
${generated}
        // END GENERATED
      ],
    },
  ];
</script>`;

function fixture(files, html) {
  const root = mkdtempSync(join(tmpdir(), 'docs-map-'));
  for (const [path, text] of Object.entries({ ...files, [HTML]: html })) {
    mkdirSync(join(root, path, '..'), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

test('scanTree groups src by subfolder, types them and sorts files', () => {
  const root = fixture(
    { 'src/app.js': '', 'src/ui/b.js': '', 'src/ui/a.js': '', 'Translation/EN.json': '{}' },
    page(),
  );
  try {
    assert.deepEqual(scanTree(root), [
      ['Core', 'src', ['src/app.js']],
      ['UI', 'src/ui', ['src/ui/a.js', 'src/ui/b.js']],
      ['Storage', 'Translation', ['Translation/EN.json']],
      ['Core', 'docs', [HTML]],
    ]);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('updateHtml is idempotent and leaves everything outside the markers alone', () => {
  const branches = [['Core', 'src', ['src/app.js']]];
  const once = updateHtml(page('KEEP'), branches);
  assert.ok(hasMarkers(once));
  assert.ok(once.includes("'src/app.js'") && once.includes('KEEP'));
  assert.equal(updateHtml(once, branches), once);
});

test('checkDocs only warns: stale tree, dead links, unmapped src files, missing doc paths', () => {
  const root = fixture(
    {
      'src/app.js': '',
      'src/new.js': '',
      'README.md': 'see `src/app.js` and `src/gone.js`',
    },
    page("['Core', 'x', ['src/app.js', 'src/dead.js']],"),
  );
  try {
    const messages = checkDocs(root).map((item) => item.message);
    assert.ok(
      messages.some((m) => m.includes('docs:map')),
      'stale tree',
    );
    assert.ok(
      messages.some((m) => m.includes('src/dead.js')),
      'dead link',
    );
    assert.ok(
      messages.some((m) => m.includes('src/new.js')),
      'unmapped file',
    );
    assert.ok(
      messages.some((m) => m.includes('src/gone.js')),
      'missing path in README',
    );
    assert.ok(!messages.some((m) => m.includes('src/app.js')));
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('run --write regenerates the tree, then reports no warnings for a consistent repo', () => {
  const root = fixture({ 'src/app.js': '' }, page("['Core', 'x', ['src/app.js']],"));
  try {
    const lines = [];
    assert.deepEqual(run(root, { write: true, log: (line) => lines.push(line) }), []);
    assert.ok(readFileSync(join(root, HTML), 'utf8').includes("'docs/responsive-architecture.html'"));
    assert.ok(lines.at(-1).includes('沒有警告'));
    assert.deepEqual(run(root, { log: () => {} }), []);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('the checker never throws and formats GitHub annotations', () => {
  const lines = [];
  const warnings = run(join(tmpdir(), 'docs-map-missing-dir'), {
    github: true,
    log: (line) => lines.push(line),
  });
  assert.ok(Array.isArray(warnings));
  assert.ok(lines.every((line) => line.startsWith('::warning ') || line.includes('沒有警告')));
});
