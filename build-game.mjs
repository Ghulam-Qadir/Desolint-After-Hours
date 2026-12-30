// Builds "DESOL INT - After Hours.html" as a single self-contained offline HTML file from game-src/ and the original walkthrough.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.dirname(fileURLToPath(import.meta.url));
const origPath = path.join(root, 'Walk through the office.html');
const srcDir = path.join(root, 'game-src');
const outPath = path.join(root, 'DESOL INT - After Hours.html');

const orig = fs.readFileSync(origPath, 'utf8');

// 1. Extract the original vendor modules from M (three, three-core, rapier).
const marker = '{ const M = ';
const mStart = orig.indexOf(marker) + marker.length;
let depth = 0, inStr = false, esc = false, mEnd = -1;
for (let i = mStart; i < orig.length; i++) {
  const c = orig[i];
  if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
  if (c === '"') inStr = true;
  else if (c === '{') depth++;
  else if (c === '}') { depth--; if (depth === 0) { mEnd = i + 1; break; } }
}
if (mEnd < 0) throw new Error('Could not locate M in original HTML');
const origM = JSON.parse(orig.slice(mStart, mEnd));

const M = {
  'three-core': origM['three-core'],
  'three': origM['three'],
  '@dimforge/rapier3d-compat': origM['@dimforge/rapier3d-compat'],
};

// 2. Add every game module from game-src/office (excluding original viewer.js; main.js is the game entry).
for (const f of fs.readdirSync(path.join(srcDir, 'office')).filter(f => f.endsWith('.js') && f !== 'viewer.js').sort()) {
  M['office/' + f] = fs.readFileSync(path.join(srcDir, 'office', f), 'utf8');
}

// 3. Original asset bootstrap: OFFICE_ART, OFFICE_BIN (gzip base64 light.bin), OFFICE_FILE, OFFICE_FAIL and error listeners.
const aStart = orig.indexOf('const OFFICE_ART');
const aEnd = orig.indexOf('{ const M = ');
if (aStart < 0 || aEnd <= aStart) throw new Error('Could not locate asset bootstrap block');
const assetBoot = orig.slice(aStart, aEnd);

// 4. Serialize module map safely (escape '<' inside JSON strings so '</script>' cannot terminate the script).
const entries = Object.entries(M).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v).replace(/</g, '\\u003c')}`).join(',\n');
const tail = `{ const M = {\n${entries}\n}, imports = {}; for (const k in M) imports[k] = URL.createObjectURL(new Blob([M[k]], { type: 'text/javascript' })); const m = document.createElement('script'); m.type = 'importmap'; m.textContent = JSON.stringify({ imports }); document.head.append(m); const s = document.createElement('script'); s.type = 'module'; s.textContent = "import 'office/main.js';"; document.body.append(s); }\n</script>\n</body>\n</html>\n`;

const head = fs.readFileSync(path.join(srcDir, 'head.html'), 'utf8');
const html = head + assetBoot + tail;
fs.writeFileSync(outPath, html, 'utf8');

console.log(`Built: ${outPath}`);
console.log(`Size: ${(fs.statSync(outPath).size / 1048576).toFixed(2)} MB | Modules: ${Object.keys(M).length}`);
