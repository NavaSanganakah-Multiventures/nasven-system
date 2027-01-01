"""Run with Python Playwright and a local Account build on port 3221."""
from playwright.sync_api import expect, sync_playwright

BASE = "http://127.0.0.1:3221"
SDK = "https://challenges.cloudflare.com/turnstile/"
STUB = """window.turnstile = {
  render(el, options) { window.opts = options; return 'fixture' },
  remove() { window.opts = null }
}"""


def check(browser, width):
    page = browser.new_page(viewport={"width": width, "height": 900})
    page.set_default_timeout(6000)
    requests = []

    def intercept(route):
        url = route.request.url
        if url.endswith("/registration-config"):
            return route.fulfill(json={"data": {"siteKey": "fixture"}},
                                 headers={"Access-Control-Allow-Origin": "*"})
        if url.startswith(SDK):
            requests.append(url)
            if len(requests) == 1:
                return route.abort()
            return route.fulfill(content_type="application/javascript", body=STUB)
        if url.startswith(BASE + "/"):
            return route.continue_()
        return route.abort()

    page.route("**/*", intercept)
    page.goto(BASE + "/register")
    submit = page.locator("form button[type=submit]").first
    email = page.get_by_placeholder("name@example.com")
    retry = page.get_by_role("button", name="सुरक्षा जाँच फिर से करें")
    expect(retry).to_be_visible()
    email.fill("test@example.com")
    for _ in range(2):
        expect(submit).to_be_disabled()
        retry.click()
        page.wait_for_function("!!window.opts")
        assert len(requests) == 2
        assert page.evaluate("[opts.sitekey, opts.action]") == ["fixture", "register"]
        expect(email).to_have_value("test@example.com")
        expect(submit).to_be_disabled()
        page.evaluate("opts.callback('fixture')")
        expect(submit).to_be_enabled()
        page.evaluate("opts['expired-callback']()")
        expect(submit).to_be_disabled()
    page.close()
    print(width, "PASS")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path="/usr/bin/chromium")
        for width in (390, 1280):
            check(browser, width)
        browser.close()
