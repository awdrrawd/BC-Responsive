// 維護 docs/responsive-architecture.html 的資料夾樹，並檢查文件是否與檔案一致。
//   npm run docs:map    依實際檔案重寫頁內「GENERATED」區塊（只有資料夾樹；功能分類是人工整理）
//   npm run docs:check  只檢查並印出警告
// 這是提醒工具，不是合併條件：任何問題都只輸出警告，結束碼固定為 0（GitHub Actions 下輸出為 ::warning 註解）。
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const HTML = 'docs/responsive-architecture.html';
// 先列出的先顯示。type 對應架構頁的色彩分類。
export const TREE_DIRS = ['src', 'Translation', 'scripts', 'tests', 'docs', 'dev', 'licenses', 'assets'];
const TYPE_BY_DIR = {
  'src/ui': 'UI',
  'src/integrations': 'Hook',
  Translation: 'Storage',
  dev: 'UI',
  assets: 'UI',
};
// 這些文件是「現況」說明，路徑必須存在；其餘 docs 是依日期的歷史紀錄，會提到已移除的檔案，不檢查。
export const CURRENT_DOCS = ['README.md', 'README.en.md', 'docs/architecture-review.md'];
const BEGIN = '// BEGIN GENERATED: folders';
const END = '// END GENERATED';
const PATH_PATTERN = new RegExp(
  `(?:${[...TREE_DIRS, 'integrations'].join('|')})/[A-Za-z0-9_./-]+\\.[a-z0-9]+`,
  'g',
);

const listDir = (root, dir) =>
  readdirSync(join(root, dir), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1));

export function allFiles(root, dir) {
  if (!existsSync(join(root, dir))) return [];
  return listDir(root, dir).flatMap((entry) =>
    entry.isDirectory() ? allFiles(root, posix.join(dir, entry.name)) : [posix.join(dir, entry.name)],
  );
}

// 每個資料夾一組；src 只有最上層的檔案算一組，其子資料夾各自一組。
export function scanTree(root) {
  const branches = [];
  const push = (dir, files) => {
    if (files.length) branches.push([TYPE_BY_DIR[dir] ?? 'Core', dir, files]);
  };
  for (const top of TREE_DIRS) {
    if (!existsSync(join(root, top))) continue;
    if (top !== 'src') {
      push(top, allFiles(root, top));
      continue;
    }
    push(
      'src',
      listDir(root, 'src')
        .filter((entry) => entry.isFile())
        .map((entry) => `src/${entry.name}`),
    );
    for (const entry of listDir(root, 'src'))
      if (entry.isDirectory()) push(`src/${entry.name}`, allFiles(root, `src/${entry.name}`));
  }
  return branches;
}

export function renderBranches(branches, indent = ' '.repeat(12)) {
  const q = (value) => `'${value}'`;
  return branches
    .map(([type, dir, files]) =>
      [
        `${indent}[`,
        `${indent}  ${q(type)},`,
        `${indent}  ${q(dir)},`,
        `${indent}  [`,
        ...files.map((file) => `${indent}    ${q(file)},`),
        `${indent}  ],`,
        `${indent}],`,
      ].join('\n'),
    )
    .join('\n');
}

const generatedBlock = /(^[ \t]*\/\/ BEGIN GENERATED: folders[^\n]*\n)([\s\S]*?)(^[ \t]*\/\/ END GENERATED)/m;

export function hasMarkers(html) {
  return generatedBlock.test(html);
}

export function updateHtml(html, branches) {
  return html.replace(
    generatedBlock,
    (_all, begin, _old, end) => `${begin}${renderBranches(branches)}\n${end}`,
  );
}

const pathsIn = (text) => [...text.matchAll(PATH_PATTERN)].map((match) => match[0]);

// 回傳 [{ file, message }]。永遠不丟例外、不改檔（寫入由呼叫者決定）。
export function checkDocs(root, { html } = {}) {
  const warnings = [];
  const warn = (file, message) => warnings.push({ file, message });
  const exists = (path) => existsSync(join(root, path));
  const page = html ?? (exists(HTML) ? readFileSync(join(root, HTML), 'utf8') : null);
  if (page === null) {
    warn(HTML, '找不到架構頁');
  } else if (!hasMarkers(page)) {
    warn(HTML, `缺少 ${BEGIN} 標記，資料夾樹無法自動更新`);
  } else {
    if (updateHtml(page, scanTree(root)) !== page)
      warn(HTML, '資料夾樹與實際檔案不同，請執行 npm run docs:map');
    const curated = page.replace(generatedBlock, '');
    const mentioned = new Set(pathsIn(curated));
    for (const path of new Set(pathsIn(page))) if (!exists(path)) warn(HTML, `連結的檔案不存在：${path}`);
    for (const file of allFiles(root, 'src'))
      if (!mentioned.has(file)) warn(HTML, `src 檔案尚未歸入任何功能分類：${file}`);
  }
  for (const doc of CURRENT_DOCS) {
    if (!exists(doc)) continue;
    const text = readFileSync(join(root, doc), 'utf8');
    for (const [, path] of text.matchAll(new RegExp('`(' + PATH_PATTERN.source + ')`', 'g')))
      if (!exists(path)) warn(doc, `提到的檔案不存在：${path}`);
  }
  return warnings;
}

export function formatWarning({ file, message }, github = false) {
  return github ? `::warning file=${file},title=docs-map::${message}` : `警告 ${file}：${message}`;
}

export function run(root, { write = false, log = console.log, github = false } = {}) {
  try {
    const target = join(root, HTML);
    if (write && existsSync(target)) {
      const html = readFileSync(target, 'utf8');
      if (hasMarkers(html)) {
        const next = updateHtml(html, scanTree(root));
        if (next !== html) {
          writeFileSync(target, next);
          log(`已更新 ${HTML} 的資料夾樹`);
        } else log(`${HTML} 的資料夾樹已是最新`);
      }
    }
    const warnings = checkDocs(root);
    for (const item of warnings) log(formatWarning(item, github));
    if (!warnings.length) log('文件檢查：沒有警告');
    return warnings;
  } catch (error) {
    // 工具自己壞了也只提醒，不讓文件檢查擋住合併。
    log(formatWarning({ file: HTML, message: `文件檢查工具發生錯誤：${error?.message ?? error}` }, github));
    return [];
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run(fileURLToPath(new URL('../', import.meta.url)), {
    write: process.argv.includes('--write'),
    github: process.env.GITHUB_ACTIONS === 'true',
  });
}
