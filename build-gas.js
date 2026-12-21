// =========================================================================
// BUILDER GOOGLE APPS SCRIPT (dist-gas/)
// Membungkus index.html, dashboard-*.js, gambar lokal, dan google-apps-script.js
// menjadi paket siap upload ke Google Apps Script (via `clasp push` atau manual)
// tanpa mengubah file sumber lokal di root workspace.
//
// Cara pakai:
//   node build-gas.js
// =========================================================================
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const OUT_DIR = path.join(ROOT, 'dist-gas');
const SCRIPT_ID = '1SD4BG79yXJVX8iFRsWpHg9qoIbItAnP0ezdPHJPxNzLjvXiaACSxRAbA';

fs.mkdirSync(OUT_DIR, { recursive: true });

function toDataUri(relPath, mime) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) return null;
  const b64 = fs.readFileSync(full).toString('base64');
  return `data:${mime};base64,${b64}`;
}

function safeInlineScript(jsCode) {
  // Hindari literal </script yang bisa memotong tag HTML
  return jsCode.replace(/<\/script/gi, '<\\/script');
}

// -------------------------------------------------------------------------
// 1. Code.gs (Dual-Mode: Web App HTML + JSON API + native google.script.run)
// -------------------------------------------------------------------------
let gasSrc = fs.readFileSync(path.join(ROOT, 'google-apps-script.js'), 'utf8');

const doGetNeedle = 'function doGet(e) {';
const doGetStart = gasSrc.indexOf(doGetNeedle);
const normKeyNeedle = '// Normalisasi alias snake_case / kebab-case ke camelCase';
const doGetEnd = gasSrc.indexOf(normKeyNeedle);
if (doGetStart === -1 || doGetEnd === -1) {
  throw new Error('Tidak dapat menemukan blok doGet(e) di google-apps-script.js');
}

const originalDoGetBlock = gasSrc.slice(doGetStart, doGetEnd);
// Ubah doGet(e) asli menjadi handler internal apiGetObj_(p) agar dipakai bersama oleh doGet() & apiGet()
const apiHandlerBody = originalDoGetBlock
  .replace('function doGet(e) {', 'function apiGetObj_(p) {')
  .replace('const p = (e && e.parameter) || {};', 'p = p || {};')
  .replace(/\breturn json_\(/g, 'return (');

const dualModeEntry = `function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function parseQueryString_(qs) {
  const params = {};
  String(qs || '').replace(/^\\?/, '').split('&').forEach(function (pair) {
    if (!pair) return;
    const eq = pair.indexOf('=');
    const k = eq === -1 ? pair : pair.slice(0, eq);
    const v = eq === -1 ? '' : pair.slice(eq + 1);
    try {
      params[decodeURIComponent(k.replace(/\\+/g, ' '))] = decodeURIComponent(v.replace(/\\+/g, ' '));
    } catch (e) {
      params[k] = v;
    }
  });
  return params;
}

// Dipanggil langsung oleh frontend via google.script.run (bebas CORS & mendukung akses internal organisasi)
function apiGet(queryStr) {
  return JSON.stringify(apiGetObj_(parseQueryString_(queryStr)));
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  // Tanpa parameter API -> render tampilan Dashboard HTML
  if (!p.sheet && !p.sheets && !p.action) {
    return HtmlService.createTemplateFromFile('index')
      .evaluate()
      .setTitle('Dasbor Learning & Development | Pani Gold Project')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1.0')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
  return json_(apiGetObj_(p));
}

${apiHandlerBody}`;

const codeGs = gasSrc.slice(0, doGetStart) + dualModeEntry + gasSrc.slice(doGetEnd);
fs.writeFileSync(path.join(OUT_DIR, 'Code.gs'), codeGs, 'utf8');

// -------------------------------------------------------------------------
// 2. index.html + dashboard-assets.html (Base64 tanpa duplikasi + <?!= include('...'); ?>)
// -------------------------------------------------------------------------
let htmlSrc = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

const assetDefs = [
  { key: 'logo', file: 'Logo-MGR-Long-default.png', mime: 'image/png' },
  { key: 'amb1', file: 'ambassador-1.webp', mime: 'image/webp' },
  { key: 'amb2', file: 'ambassador-2.webp', mime: 'image/webp' },
  { key: 'fav',  file: 'favicon.png', mime: 'image/png' }
];
const assetUris = {};
for (const a of assetDefs) {
  const uri = toDataUri(a.file, a.mime);
  if (uri) assetUris[a.key] = uri;
}

// Ganti atribut src/href aset lokal dengan data-gas-asset agar tidak duplikat Base64 di index.html
htmlSrc = htmlSrc
  .replace(/src="Logo-MGR-Long-default\.png"/g, 'src="" data-gas-asset="logo"')
  .replace(/src="ambassador-1\.webp"/g, 'src="" data-gas-asset="amb1"')
  .replace(/src="ambassador-2\.webp"/g, 'src="" data-gas-asset="amb2"')
  .replace(/href="favicon\.png"/g, 'href="" data-gas-asset="fav"');

// Hapus preload gambar lokal bila ada agar tidak memicu request 404 di Apps Script
htmlSrc = htmlSrc.replace(/<link[^>]+rel="preload"[^>]+(?:ambassador|Logo-MGR|favicon)[^>]*>/gi, '');

const assetsHtml = `<script>
(function(){
  var A = ${JSON.stringify(assetUris)};
  function applyGasAssets(){
    document.querySelectorAll('[data-gas-asset]').forEach(function(el){
      var u = A[el.getAttribute('data-gas-asset')];
      if (!u) return;
      if (el.tagName === 'LINK') el.setAttribute('href', u);
      else el.setAttribute('src', u);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyGasAssets);
  else applyGasAssets();
})();
</script>
`;
fs.writeFileSync(path.join(OUT_DIR, 'dashboard-assets.html'), assetsHtml, 'utf8');

const scriptTagsRe = /<script\s+src="dashboard-core\.js"><\/script>\s*<script\s+src="dashboard-engine\.js"><\/script>\s*<script\s+src="dashboard-report\.js"><\/script>\s*<script\s+src="dashboard-mitra\.js"><\/script>\s*<script\s+src="dashboard-mekanikal\.js"><\/script>/;
if (!scriptTagsRe.test(htmlSrc)) {
  throw new Error('Tidak menemukan 5 tag <script src="dashboard-*.js"> di index.html');
}
htmlSrc = htmlSrc.replace(
  scriptTagsRe,
  "<?!= include('dashboard-assets'); ?>\n<?!= include('dashboard-core'); ?>\n<?!= include('dashboard-engine'); ?>\n<?!= include('dashboard-report'); ?>\n<?!= include('dashboard-mitra'); ?>\n<?!= include('dashboard-mekanikal'); ?>"
);
fs.writeFileSync(path.join(OUT_DIR, 'index.html'), htmlSrc, 'utf8');

// -------------------------------------------------------------------------
// 3. dashboard-core.html, dashboard-engine.html (native google.script.run), dashboard-report.html
// -------------------------------------------------------------------------
const coreJs = fs.readFileSync(path.join(ROOT, 'dashboard-core.js'), 'utf8');
fs.writeFileSync(
  path.join(OUT_DIR, 'dashboard-core.html'),
  `<script>\n${safeInlineScript(coreJs)}\n</script>\n`,
  'utf8'
);

let engineJs = fs.readFileSync(path.join(ROOT, 'dashboard-engine.js'), 'utf8');
const fetchNeedle = '  async function fetchJson(query, force, timeoutMs, retries) {\n';
if (!engineJs.includes(fetchNeedle)) {
  throw new Error('Tidak menemukan fetchJson di dashboard-engine.js');
}
const gasBridgeSnippet = `  async function fetchJson(query, force, timeoutMs, retries) {
    // Jika berjalan di dalam Web App Google Apps Script, panggil langsung via google.script.run (zero CORS)
    if (typeof google !== 'undefined' && google.script && google.script.run) {
      const qs = query + (force ? '&nocache=1' : '');
      let gasErr;
      for (let attempt = 0; attempt <= (retries == null ? 1 : retries); attempt++) {
        try {
          const text = await new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error('Waktu habis (server Apps Script lambat)')), timeoutMs || 150000);
            google.script.run
              .withSuccessHandler(res => { clearTimeout(timer); resolve(res); })
              .withFailureHandler(err => { clearTimeout(timer); reject(new Error(err && err.message ? err.message : String(err))); })
              .apiGet(qs);
          });
          return typeof text === 'string' ? JSON.parse(text) : text;
        } catch (e) {
          gasErr = e;
          if (attempt < (retries == null ? 1 : retries)) await new Promise(r => setTimeout(r, 1500));
        }
      }
      throw gasErr;
    }
`;
engineJs = engineJs.replace(fetchNeedle, gasBridgeSnippet);
fs.writeFileSync(
  path.join(OUT_DIR, 'dashboard-engine.html'),
  `<script>\n${safeInlineScript(engineJs)}\n</script>\n`,
  'utf8'
);

const reportJs = fs.readFileSync(path.join(ROOT, 'dashboard-report.js'), 'utf8');
fs.writeFileSync(
  path.join(OUT_DIR, 'dashboard-report.html'),
  `<script>\n${safeInlineScript(reportJs)}\n</script>\n`,
  'utf8'
);

const mitraJs = fs.readFileSync(path.join(ROOT, 'dashboard-mitra.js'), 'utf8');
fs.writeFileSync(
  path.join(OUT_DIR, 'dashboard-mitra.html'),
  `<script>\n${safeInlineScript(mitraJs)}\n</script>\n`,
  'utf8'
);

const mekanikalJs = fs.readFileSync(path.join(ROOT, 'dashboard-mekanikal.js'), 'utf8');
fs.writeFileSync(
  path.join(OUT_DIR, 'dashboard-mekanikal.html'),
  `<script>\n${safeInlineScript(mekanikalJs)}\n</script>\n`,
  'utf8'
);

// -------------------------------------------------------------------------
// 4. appsscript.json & .clasp.json (terhubung langsung ke Script ID tujuan)
// -------------------------------------------------------------------------
const manifest = {
  timeZone: 'Asia/Makassar',
  dependencies: {},
  exceptionLogging: 'STACKDRIVER',
  runtimeVersion: 'V8',
  webapp: {
    executeAs: 'USER_DEPLOYING',
    access: 'ANYONE_ANONYMOUS'
  }
};
fs.writeFileSync(path.join(OUT_DIR, 'appsscript.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

const claspCfg = {
  scriptId: SCRIPT_ID,
  rootDir: '.'
};
fs.writeFileSync(path.join(OUT_DIR, '.clasp.json'), JSON.stringify(claspCfg, null, 2) + '\n', 'utf8');

// Ringkasan hasil build
const files = fs.readdirSync(OUT_DIR);
console.log('Build Apps Script selesai ke folder dist-gas/:');
files.forEach(f => {
  const kb = (fs.statSync(path.join(OUT_DIR, f)).size / 1024).toFixed(1);
  console.log(` - ${f.padEnd(24)} ${kb.padStart(7)} KB`);
});
