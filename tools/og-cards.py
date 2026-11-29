from playwright.sync_api import sync_playwright
from PIL import Image
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); pg=b.new_page(viewport={'width':1200,'height':630})
    for k in ['hub','tip','t','proof','price','wow','profile','giveaway']:
        pg.goto(f'http://127.0.0.1:9041/_ogtmp/og.html#{k}',wait_until='networkidle'); pg.reload(wait_until='networkidle')
        pg.evaluate('document.fonts.ready'); pg.wait_for_timeout(500)
        pg.locator('#og').screenshot(path=f'/tmp/w1/og-{k}.png')
        Image.open(f'/tmp/w1/og-{k}.png').convert('RGB').save(f'../website/site/images/x/og-{k}.jpg',quality=88,optimize=True,progressive=True)
    b.close()
