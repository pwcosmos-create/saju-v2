import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'out', 'web');
const bundleBase = new URL('https://bundle.test/app/web/');
let checked = 0;
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) { walk(file); continue; }
    if (!file.endsWith('.html')) continue;
    const rel = path.relative(out, file).split(path.sep).join('/');
    const html = fs.readFileSync(file, 'utf8');
    const page = new URL(rel, bundleBase);
    const baseHref = html.match(/<base\s+href="([^"]+)"/i)?.[1];
    assert.ok(baseHref, `${rel}: missing base`);
    const base = new URL(baseHref, page);
    assert.equal(base.href, bundleBase.href, `${rel}: incorrect bundle base`);
    for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const value = match[1];
      if (!/^(?:\.\.\/|\.\/)*(?:privacy\/index\.html|terms\/index\.html|_next\/|toss-analyze\.js)/.test(value)) continue;
      const resolved = new URL(value, base);
      assert.ok(resolved.href.startsWith(bundleBase.href), `${rel}: link escapes bundle: ${value}`);
      const asset = decodeURIComponent(resolved.pathname.slice(bundleBase.pathname.length));
      assert.ok(fs.existsSync(path.join(out, asset)), `${rel}: missing asset ${asset}`);
      checked++;
    }
  }
}
walk(out);
assert.ok(checked > 0);
assert.ok(fs.existsSync(path.join(root, 'app', 'api')), 'API routes must be restored');
assert.ok(!fs.existsSync(path.join(root, 'app', '_api_stashed_for_toss_export')), 'API stash must be removed');
console.log(`PASS: ${checked} static asset/legal links and restored API routes`);
