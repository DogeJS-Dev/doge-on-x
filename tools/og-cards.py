"""Renders site/images/x/og-*.jpg (1200x630 link-preview cards) from tools/og-card.html. Usage: python3 tools/og-cards.py /path/to/site"""
import os, sys
from playwright.sync_api import sync_playwright
from PIL import Image
site = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '../website/site')
html = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'og-card.html')
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--allow-file-access-from-files'])
    pg = b.new_page(viewport={'width': 1200, 'height': 630})
    for k in ['hub', 'tip', 't', 'proof', 'price', 'wow', 'profile', 'giveaway']:
        pg.goto(f'file://{html}?site=file://{site}#{k}', wait_until='networkidle'); pg.reload(wait_until='networkidle')
        pg.evaluate('document.fonts.ready'); pg.wait_for_timeout(500)
        tmp = f'/tmp/og-{k}.png'
        pg.locator('#og').screenshot(path=tmp)
        Image.open(tmp).convert('RGB').save(os.path.join(site, 'images', 'x', f'og-{k}.jpg'), quality=88, optimize=True, progressive=True)
        print('og', k)
    b.close()
