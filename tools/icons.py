# 用啟動畫面的小計算機產生桌面圖示（網頁與 Android），需要 playwright 與 pillow
import io, os, re
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
h = open(os.path.join(ROOT, 'src/index.html'), encoding='utf8').read()
# 外框直接鋪滿整張圖（手機會自己裁圓角），中間的面板依用途縮放
logo = re.search(r'<div id="sp" hidden>(<svg.*?</svg>)', h, re.S).group(1)
logo, n = re.subn(r'<rect width="512" height="512" rx="128"[^>]*/>', '', logo)
assert n == 1
CSS = '*{margin:0}html{background:transparent}.b{position:relative;width:512px;height:512px;overflow:hidden}.bg{background:#d9c0a7}svg{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);stroke-linecap:round;stroke-linejoin:round;fill:none}'
# 檔名：大小、面板佔整張圖的比例、是否含底色
OUT = [('docs/icons/180.png', 180, .828, 1), ('docs/icons/192.png', 192, .828, 1), ('docs/icons/512.png', 512, .828, 1), ('docs/icons/512m.png', 512, .6, 1),
       ('android/app/src/main/res/mipmap-xxxhdpi/ic_fg.png', 432, .47, 0)]  # 後兩張外圍會被裁掉，面板要小一點
with sync_playwright() as p:
    g = p.chromium.launch().new_context(viewport={'width': 512, 'height': 512}, device_scale_factor=2).new_page()
    for f, n, k, bg in OUT:
        g.set_content(f'<style>{CSS}svg{{width:{k/.828*100}%;height:{k/.828*100}%}}</style><div class="b {"bg" if bg else ""}">{logo}</div>')
        im = Image.open(io.BytesIO(g.screenshot(omit_background=not bg))).convert('RGB' if bg else 'RGBA').resize((n, n), Image.LANCZOS)
        im.save(os.path.join(ROOT, f), optimize=True)
