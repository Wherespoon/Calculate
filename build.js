// 把 src/ 的 CSS、JS 壓縮後全部放進單一 docs/index.html：第一次開啟只要一個請求就能顯示。
const fs = require('fs'), esbuild = require('esbuild');
const rd = f => fs.readFileSync(`${__dirname}/src/${f}`, 'utf8');
let html = rd('index.html');
const files = [...html.matchAll(/<script src="([^"]+)"><\/script>\n?/g)];
const js = esbuild.transformSync(files.map(m => rd(m[1])).join('\n;'), { minify: true, format: 'iife', target: 'es2020', charset: 'utf8' }).code.trim();
const css = esbuild.transformSync(rd('style.css'), { loader: 'css', minify: true, target: 'safari14', charset: 'utf8' }).code.trim();
if (/<\/script/i.test(js)) throw new Error('JS 內不可出現 </script');
for (const m of files) html = html.replace(m[0], () => '');
html = html.replace('<link rel="stylesheet" href="style.css">', () => `<style>${css}</style>`)
  .replace('</body>', () => `<script>${js}</script>\n</body>`)
  .replace(/<!--[\s\S]*?-->/g, '').replace(/\n\s*/g, '\n');
fs.writeFileSync(`${__dirname}/docs/index.html`, html);
console.log('docs/index.html', Buffer.byteLength(html), 'bytes, gzip', require('zlib').gzipSync(html).length);
