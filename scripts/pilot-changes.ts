import { readFile, writeFile, readdir, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, relative, resolve } from 'node:path';

// Compares the working tree with the pre-implementation baseline and refreshes
// docs/PILOT_CHANGES.md, test-results/pilot-change-manifest.json and the evidence index.
const baselinePath = resolve(
  process.env.PILOT_BASELINE ??
    '../implementation-baseline-20260919-084912/manifest.json',
);
const ignored = new Set([
  'node_modules',
  'work',
  'dist',
  'dist-pilot',
  'test-results',
  'playwright-report',
  '.git',
  '.tools',
  '.openai',
  '.sites-runtime',
  '.pnpm-store',
]);
const readJson = async (path: string) =>
  JSON.parse((await readFile(path, 'utf8')).replace(/^﻿/, ''));
const sha256 = async (path: string) =>
  createHash('sha256')
    .update(await readFile(path))
    .digest('hex');
async function walk(dir: string, out: string[]) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (ignored.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, out);
    else if (entry.isFile())
      out.push(relative('.', full).replaceAll('\\', '/'));
  }
}
const baseline = new Map<string, string>(
  ((await readJson(baselinePath)) as { path: string; sha256: string }[]).map(
    (x) => [x.path.replaceAll('\\', '/'), x.sha256.toLowerCase()],
  ),
);
const files: string[] = [];
await walk('.', files);
files.sort();
const rows: { path: string; status: '修改' | '新增'; sha256: string }[] = [];
for (const path of files) {
  if (path === 'docs/PILOT_CHANGES.md') {
    rows.push({
      path,
      status: baseline.has(path) ? '修改' : '新增',
      sha256: '',
    });
    continue;
  }
  const hash = await sha256(path);
  const before = baseline.get(path);
  if (!before) rows.push({ path, status: '新增', sha256: hash });
  else if (before !== hash) rows.push({ path, status: '修改', sha256: hash });
}
const deleted = [...baseline.keys()].filter((p) => !files.includes(p));
const counts = {
  修改: rows.filter((r) => r.status === '修改').length,
  新增: rows.filter((r) => r.status === '新增').length,
  删除: deleted.length,
};
const today = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai',
}).format(new Date());
await writeFile(
  'docs/PILOT_CHANGES.md',
  [
    '# 多人试用文件变更清单',
    '',
    `比较基线：${relative('.', baselinePath).replaceAll('\\', '/')}。排除依赖、构建、测试证据、临时数据库与本机工具。自身清单计入新增数但不做自引用哈希。生成命令：\`pnpm run manifest:changes\`（${today}）。`,
    '',
    `修改 ${counts.修改} 个；新增 ${counts.新增} 个；删除 ${counts.删除} 个。未执行 Git 提交（交接目录无 .git）。SHA256 记录见 test-results/pilot-change-manifest.json。`,
    '',
    '| 状态 | 文件 |',
    '|---|---|',
    ...rows.map((r) => `| ${r.status} | ${r.path} |`),
    ...deleted.map((p) => `| 删除 | ${p} |`),
    '',
  ].join('\n'),
);
await writeFile(
  'test-results/pilot-change-manifest.json',
  JSON.stringify(rows, null, 2),
).catch(() => {});
const reports: Record<string, unknown> = {};
for (const name of [
  'results.json',
  'pilot-browser-msedge.json',
  'pilot-browser-chrome.json',
  'pilot-browser-firefox.json',
]) {
  try {
    reports[name] = (await readJson(`test-results/${name}`)).stats;
  } catch {
    reports[name] = null;
  }
}
const optional = async (path: string) => {
  try {
    await stat(path);
    return readJson(path);
  } catch {
    return null;
  }
};
await writeFile(
  'test-results/pilot-evidence-index.json',
  JSON.stringify(
    {
      createdAt: new Date().toISOString(),
      node: process.version,
      sourceDigest: createHash('sha256')
        .update(rows.map((r) => `${r.path}:${r.sha256}`).join('\n'))
        .digest('hex'),
      counts,
      reports,
      load: await optional('test-results/pilot-load.json'),
      restore: await optional('test-results/pilot-restore.json'),
    },
    null,
    2,
  ),
).catch(() => {});
console.log(JSON.stringify(counts));
