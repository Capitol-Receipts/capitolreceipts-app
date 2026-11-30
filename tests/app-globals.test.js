// The app's scripts share one global scope. Two files declaring the same top-level const/let/class stops the later
// file from loading at all (a SyntaxError), so every screen that file draws silently disappears.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '../apps/web/public/app/js');
const main = fs.readFileSync(path.join(__dirname, '../apps/web/app-shell/main.js'), 'utf8');
const list = JSON.parse(main.match(/APP_SCRIPTS=(\[[^\]]*\])/)[1].replace(/'/g, '"'));
test('no top-level name is declared in two app scripts', () => {
  const seen = {}, dup = [];
  for (const n of list) {
    const f = path.join(dir, n + '.js'); if (!fs.existsSync(f)) continue;
    for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
      const ids = [];
      const m = line.match(/^(?:const|let|class)\s+([A-Za-z_$][\w$]*)/); if (m) ids.push(m[1]);
      const d = line.match(/^(?:const|let)\s*\{([^}]*)\}/); if (d) d[1].split(',').forEach(x => ids.push(x.split(':').pop().split('=')[0].trim()));
      for (const id of ids) { if (seen[id] && seen[id] !== n) dup.push(`${id} in ${seen[id]} and ${n}`); else seen[id] = n; }
    }
  }
  assert.deepStrictEqual(dup, []);
});
