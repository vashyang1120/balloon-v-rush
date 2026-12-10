'use strict';
const { execFileSync } = require('node:child_process');
const { mkdirSync, writeFileSync, readFileSync, readdirSync, mkdtempSync, rmSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { tmpdir } = require('node:os');

const root = resolve(__dirname, '../..');
const output = resolve(process.argv[2] || 'dist');
const ref = process.argv[3] || 'HEAD';
const entries = ['rpg-continent1-universe', 'rpg-dual-continent-test'];
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const commit = git('rev-parse', '--verify', ref + '^{commit}');
if (output === root || root.startsWith(output + '/')) throw Error('Choose a standalone output directory');
mkdirSync(output, { recursive: true });
if (readdirSync(output).length) throw Error('Preview output directory must be empty');
const temporary = mkdtempSync(join(tmpdir(), 'adventure-assets-'));
const archive = join(temporary, 'preview.tar');
try {
  execFileSync('git', ['archive', '--output', archive, commit, ...entries, 'assets', 'minigames', 'motion-comic'], { cwd: root });
  execFileSync('tar', ['-xf', archive, '-C', output]);
} finally {
  rmSync(temporary, { recursive: true, force: true });
}

const build = { commit, version: 'adventure-v0.4.13-asset-loading-stability-release-2-test-1', preview: true };
const envelope = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; "
  + "img-src 'self' data: blob: https://vashyang1120.github.io/balloon-v-universe/assets/avatars/; "
  + "media-src 'self' blob: data:; connect-src 'self'; form-action 'none'; base-uri 'none'";
writeFileSync(join(output, 'build.json'), JSON.stringify(build, null, 2) + '\n');
const bootstrap = `
  globalThis.ADVENTURE_BUILD = Object.freeze(${JSON.stringify(build)});
  const previewURL = new URL(location.href);
  previewURL.searchParams.set('guest', '1');
  previewURL.searchParams.set('sandbox', '1');
  previewURL.searchParams.delete('bvPlayerId');
  if (previewURL.href !== location.href) history.replaceState(null, '', previewURL);
`;
for (const directory of [...entries, 'minigames/whack-a-mole', 'minigames/volleyball', 'motion-comic/player']) {
  const file = join(output, directory, 'index.html');
  let html = readFileSync(file, 'utf8');
  html = html.replace(/<head>/i, `<head>\n<meta http-equiv="Content-Security-Policy" content="${envelope}">\n`);
  if (entries.includes(directory)) {
    html = html.replace(/<script[^>]*src="https:\/\/[^"]*universe-sdk\.js[^"]*"[^>]*><\/script>/, '');
    const charset = /<meta charset="utf-8"\s*\/?>/i;
    if (!charset.test(html)) throw Error('Missing charset in ' + directory);
    html = html.replace(charset, match => match + '\n<script>' + bootstrap + '</script>');
    html = html.replace(/((?:asset-loader|main)\.js)\?v=[^"]+/g, '$1?v=' + commit);
  }
  writeFileSync(file, html);
}

writeFileSync(join(output, 'index.html'), `<!doctype html>
<html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>派對島｜素材載入 Release 2 Test 1</title>
<style>body{font:16px/1.6 system-ui;margin:0;padding:32px;background:#1d1532;color:#fff}
main{margin:auto;max-width:38rem} a{display:block;color:#ffe692;padding:8px 0} code{overflow-wrap:anywhere}</style>
<main><h1>派對島素材載入測試</h1><p>Release 2 Test 1 · 訪客沙盒</p>
<a href="rpg-continent1-universe/">第一大陸｜一般入口</a>
<a href="rpg-dual-continent-test/?devtools=1&ch3test=3-1">第二大陸｜小V的家</a>
<a href="rpg-dual-continent-test/?devtools=1&ch3test=start">3-4 風之峽谷｜起點</a>
<p>Build Commit <code>${commit}</code></p></main></html>
`);
console.log(commit + ' ' + output);
