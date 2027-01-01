# 用啟動畫面的小計算機產生桌面圖示（網頁與 Android），需要 playwright 與 pillow
import io, os, re
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
h = open(os.path.join(ROOT, 'src/index.html'), encoding='utf8').read()
logo = re.search(r'<div id="sp" hidden>(<svg.*?</svg>)', h, re.S).group(1).replace('#e6d5c0', '#d9bf9f')  # 圖示很小，托盤加深一點才看得清楚
CSS = '''*{margin:0}html{background:transparent}.b{position:relative;width:512px;height:512px;overflow:hidden}
.bg{background:linear-gradient(#faf3ea,#f1e3d1)}.bg:before{content:"";position:absolute;left:-25%;right:-25%;top:76%;height:110%;border-radius:50%;background:#e9d7c0}
svg{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);stroke-linecap:round;fill:none}.s svg{filter:drop-shadow(0 10px 16px #5a381c33)}'''
# 檔名：大小、圖案佔比、是否含底色
OUT = [('docs/icons/180.png', 180, .70, 1), ('docs/icons/192.png', 192, .70, 1), ('docs/icons/512.png', 512, .70, 1), ('docs/icons/512m.png', 512, .54, 1),
       ('android/app/src/main/res/mipmap-xxxhdpi/ic_fg.png', 432, .48, 0)]  # Android 前景外圍會被裁掉
with sync_playwright() as p:
    g = p.chromium.launch().new_context(viewport={'width': 512, 'height': 512}, device_scale_factor=2).new_page()
    for f, n, k, bg in OUT:
        g.set_content(f'<style>{CSS}svg{{width:{k*100}%;height:{k*100}%}}</style><div class="b {"bg s" if bg else "s"}">{logo}</div>')
        im = Image.open(io.BytesIO(g.screenshot(omit_background=not bg))).convert('RGB' if bg else 'RGBA').resize((n, n), Image.LANCZOS)
        im.save(os.path.join(ROOT, f), optimize=True)
