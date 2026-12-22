"""Browser smoke test. Needs: pip install playwright && playwright install chromium. Run: python tests/smoke.py"""
import functools, http.server, pathlib, threading
from playwright.sync_api import sync_playwright

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

root = pathlib.Path(__file__).resolve().parent.parent
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root)))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/index.html'
failed = []

def check(name, ok):
    print('PASS' if ok else 'FAIL', name)
    if not ok: failed.append(name)

with sync_playwright() as p:
    browser = p.chromium.launch()
    for w, h in [(320, 640), (390, 844), (812, 375), (768, 1024), (1024, 768), (1440, 900)]:
        page = browser.new_page(viewport={'width': w, 'height': h})
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.route('**/*', lambda r: r.continue_() if '127.0.0.1' in r.request.url else r.abort())
        page.goto(url)
        page.wait_for_selector('#ld', state='detached', timeout=15000)
        js = page.evaluate
        check(f'{w}x{h} no script errors', not errors)
        check(f'{w}x{h} no sideways scroll', js('document.documentElement.scrollWidth <= innerWidth'))
        def click(sel):
            js('s => document.querySelector(s).click()', sel)
            page.wait_for_timeout(200)
        click('#thm'); check(f'{w} theme toggle', js("document.documentElement.classList.contains('dk')"))
        click('#gst'); click('[data-g=g2]'); click('[data-g=g1]')
        check(f'{w} arcade pause screen', js("!document.getElementById('gov').classList.contains('h')"))
        click('.planet-legend [data-pick=Mars]')
        check(f'{w} planet picker', js("document.getElementById('planet-name').textContent") == 'Mars')
        click('#nx'); check(f'{w} gallery', js("document.getElementById('pc').textContent") == '2 / 6')
        click('#nx2'); check(f'{w} music next', js("document.getElementById('tt').textContent") == 'Sailor Song')
        check(f'{w} errors after interaction', not errors)
        if w == 1440:
            check('all images have alt', js("[...document.images].every(i => i.hasAttribute('alt'))"))
            check('all buttons and links are named', js("[...document.querySelectorAll('button,a')].every(e => (e.textContent + (e.getAttribute('aria-label') || '')).trim())"))
            check('main landmark and structured data', js("!!document.querySelector('main') && !!JSON.parse(document.querySelector('[type=\"application/ld+json\"]').textContent)"))
        page.close()
    browser.close()
server.shutdown()
print('FAILURES:', failed or 'none')
raise SystemExit(bool(failed))
