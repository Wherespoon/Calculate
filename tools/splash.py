# 用建置好的 docs/index.html 裡的啟動畫面，產生各尺寸 iPhone / iPad 的啟動圖（需要 playwright 與 pillow）
import io, os, re
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'docs')
SIZES = [(320,568,2),(375,667,2),(414,736,3),(375,812,3),(414,896,2),(414,896,3),(390,844,3),(428,926,3),(393,852,3),(430,932,3),(402,874,3),(440,956,3),(420,912,3),
         (768,1024,2),(744,1133,2),(810,1080,2),(820,1180,2),(834,1112,2),(834,1194,2),(834,1210,2),(1024,1366,2),(1032,1376,2)]
h = open(os.path.join(ROOT, 'index.html'), encoding='utf8').read()
css, sp = re.search(r'<style>.*?</style>', h, re.S).group(0), re.search(r'<div id="sp" hidden>.*?</svg></div>', h, re.S).group(0).replace(' hidden', '')
os.makedirs(os.path.join(ROOT, 'splash'), exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, ht, d in SIZES:
        g = b.new_context(viewport={'width': w, 'height': ht}, device_scale_factor=d).new_page()
        g.set_content(css + sp)
        im = Image.open(io.BytesIO(g.screenshot())).convert('RGB').quantize(256, dither=Image.Dither.NONE)
        im.save(os.path.join(ROOT, 'splash', f'{w}x{ht}x{d}.png'), optimize=True)
        g.close()
