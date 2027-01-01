// 產生 docs/：
//   index.html    首頁＋基礎計算，CSS、JS 全部內嵌；壓縮後要在 14 KB 內，手機第一趟連線就能送完
//   more.*.js     工程、單位、貨幣，首頁顯示後才載入；檔名含內容雜湊，新舊版不會混用
//   sw.js         離線快取，版本號由內容算出
const fs = require('fs'), crypto = require('crypto'), zlib = require('zlib'), esbuild = require('esbuild');
const rd = f => fs.readFileSync(`${__dirname}/src/${f}`, 'utf8'), out = (f, s) => fs.writeFileSync(`${__dirname}/docs/${f}`, s);
const hash = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 8);
const js = files => esbuild.transformSync(files.map(rd).join('\n;'), { minify: true, format: 'iife', target: 'es2020', charset: 'utf8' }).code.trim();
const style = f => esbuild.transformSync(rd(f), { loader: 'css', minify: true, target: 'safari14', charset: 'utf8' }).code.trim();

const more = `document.head.append(Object.assign(document.createElement('style'),{textContent:${JSON.stringify(style('more.css'))}}));` + js(['sci.js', 'bot.js', 'units.js', 'more.js']), name = `more.${hash(more)}.js`;
for (const f of fs.readdirSync(`${__dirname}/docs`)) if (/^more\..*\.js$/.test(f) && f !== name) fs.unlinkSync(`${__dirname}/docs/${f}`);
out(name, more);

let html = rd('index.html');
const tags = [...html.matchAll(/<script src="([^"]+)"><\/script>\n?/g)];
const core = js(tags.map(m => m[1])).replace('__MORE__', name);
if (/<\/script/i.test(core)) throw new Error('JS 內不可出現 </script');
for (const m of tags) html = html.replace(m[0], '');
html = html.replace('<link rel="stylesheet" href="style.css">', () => `<style>${style('style.css')}</style>`)
  .replace('</body>', () => `<script>${core}</script>\n</body>`)
  .replace(/<!--[\s\S]*?-->/g, '').replace(/\n\s*/g, '\n');
out('index.html', html);
out('sw.js', rd('sw.js').replace('__VER__', 'calc-' + hash(html + more + fs.readFileSync(`${__dirname}/docs/manifest.webmanifest`))).replace('__MORE__', name));
const size = zlib.gzipSync(html).length;
console.log('index.html', size, 'bytes gzip;', name, zlib.gzipSync(more).length);
if (size > 14000) console.log('※ 首頁超過 14 KB，第一次開啟會多一趟來回');
