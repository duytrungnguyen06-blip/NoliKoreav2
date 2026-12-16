"""Smoke-test the Pages subpath with a fresh Chrome profile and no Gemini key."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from playwright.sync_api import sync_playwright, expect


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(browser, url, width):
    page = browser.new_page(viewport={'width': width, 'height': 850})
    page.set_default_timeout(10000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('response', lambda r: errors.append(r.url) if r.url.startswith(url) and r.status >= 400 else None)
    page.route('https://**', lambda route: route.abort())
    page.goto(url)
    expect(page.locator('.lesson-card[data-study]')).to_have_count(8)
    page.locator('.wb-hub-btn').first.click()
    expect(page.locator('#wbHubTabs .wb-hub-tab').first).to_be_visible()
    page.reload()
    if width > 800:
        page.locator('#globalSearchInput').fill('안녕하세요')
        page.locator('.search-result-item').first.click()
    else:
        page.locator('.lesson-card-title').first.click()
    expect(page.locator('#studyModal.active')).to_be_visible()
    page.evaluate('navigator.serviceWorker.ready.then(() => true)')
    page.wait_for_function('!!navigator.serviceWorker.controller')
    page.context.set_offline(True)
    page.reload()
    expect(page.locator('.lesson-card[data-study]')).to_have_count(8)
    page.close()
    if errors:
        raise RuntimeError(errors)
    print(f'Chrome {width}px: OK')


with TemporaryDirectory() as root, sync_playwright() as p:
    Path(root, 'NoliKoreav2').symlink_to(Path('site').resolve(), target_is_directory=True)
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=root)) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            browser = p.chromium.launch(channel='chrome')
            for width in (1280, 390):
                exercise(browser, f'http://127.0.0.1:{server.server_port}/NoliKoreav2/', width)
            browser.close()
        finally:
            server.shutdown()
