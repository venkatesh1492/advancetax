from playwright.sync_api import sync_playwright
import base64
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1300,'height':1800})
    pg.goto('file:///home/claude/app/icon/icon.html'); pg.wait_for_timeout(800)
    pg.locator('#full').screenshot(path='full512.png', omit_background=True)
    pg.locator('#small').screenshot(path='small512.png', omit_background=True)
    data=base64.b64encode(open('full512.png','rb').read()).decode()
    pg.evaluate(f"document.getElementById('ti').src='data:image/png;base64,{data}'"); pg.wait_for_timeout(300)
    pg.locator('#thumb').screenshot(path='thumb.png')
    b.close()
