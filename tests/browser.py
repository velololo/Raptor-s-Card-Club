"""Optional acceptance test. Use a disposable local SillyTavern after initial setup."""
import json
import os
import shutil
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright


def run(browser, url):
    page = browser.new_page(viewport={"width": 1200, "height": 840}, has_touch=True)
    page.set_default_timeout(12000)
    page.goto(url)
    launcher = page.locator("#rcc-launch")
    launcher.wait_for()
    page.wait_for_load_state("networkidle", timeout=25000)
    page.wait_for_timeout(3000)
    root = page.locator("#rcc-host")
    issues, requests = [], []
    page.on("pageerror", lambda e: issues.append(str(e)))
    page.on("request", lambda r: requests.append(r.url))

    def confirm(dialog):
        if dialog.message.startswith("Сбросить статистику режима"):
            dialog.accept()
        else:
            dialog.dismiss()

    page.on("dialog", confirm)

    def act(name, value=None):
        selector = f'[data-act="{name}"]'
        if value is not None:
            selector += f'[data-value="{value}"]'
        root.locator(selector).first.click()

    def select(key, value):
        root.locator(f'[data-key="{key}"]').select_option(value)

    def snapshot(name):
        if "RCC_SCREENSHOTS" in os.environ:
            page.screenshot(path=Path(os.environ["RCC_SCREENSHOTS"]) / (name + ".png"))

    def check():
        warning = root.locator("aside")
        assert not warning.is_visible(), warning.text_content()
        assert root.locator("main").evaluate("(el) => el.scrollWidth <= el.clientWidth + 1")

    def context():
        return page.evaluate("""() => {
            const c = SillyTavern.getContext()
            return JSON.stringify([c.chat,c.chatMetadata,c.characterId,c.chatId,c.onlineStatus])
        }""")

    initial = context()
    assert json.loads(initial)[2:] == [None, None, "no_connection"]
    launcher.tap()
    check()
    snapshot("club")
    for key in ["durak.throw-in", "durak.transfer", "twenty-one.blackjack",
                "twenty-one.ochko", "poker.holdem"]:
        family, mode = key.split(".")
        act("family", family)
        select("mode", key)
        if family == "durak":
            select("players", "4")
            select("level", "Normal")
            select("delay", "0")
        else:
            if family == "poker":
                select("count", "6")
            select("delay", "150")
        act("start")
        if family == "twenty-one":
            act("move", "bet")
        page.wait_for_timeout(1500)
        check()
        snapshot(mode)
        for width, height in [(320, 640), (390, 844), (740, 360)]:
            page.set_viewport_size(dict(width=width, height=height))
            check()
            if width == 390:
                snapshot("mobile-" + mode)
        page.set_viewport_size(dict(width=1200, height=840))
        if family == "twenty-one" and root.locator("[data-value=stand]").count():
            act("move", "stand")
            root.locator(".outcome").wait_for()
        if family == "poker":
            root.locator("[data-value=fold]").wait_for()
            act("move", "fold")
        if family == "durak":
            root.locator('[data-act=select]:enabled,[data-act=move]').first.wait_for()
            cards = root.locator("[data-act=select]:enabled")
            if cards.count():
                cards.first.tap()
            act("move")
            act("move", "undo")
        check()
        act("close")
        launcher.tap()
        act("resume", key)
        check()
        act("home")
        print("OK", key, flush=True)

    act("theme")
    select("preset", "vintage")
    select("back", "moon")
    with page.expect_download() as exported:
        act("export")
    act("default")
    root.locator('[data-key="import"]').set_input_files(exported.value.path())
    root.locator('dialog[data-back="moon"]').wait_for()
    snapshot("theme")
    act("home")
    act("stats")
    select("family", "durak")
    act("reset")
    act("home")
    act("help")
    select("family", "twenty-one")
    select("mode", "twenty-one.ochko")
    act("home")
    act("close")
    assert context() == initial
    assert not issues, issues
    assert not any("/generate" in url for url in requests)
    assert all(r.startswith(url) for r in requests), requests
    print("OK chat, metadata, network, themes, filters")
    read = "() => JSON.stringify(Object.entries(localStorage).filter(([k])=>k.startsWith('raptors-card-club.')).sort())"
    before = page.evaluate(read)
    page.reload()
    launcher.wait_for()
    page.wait_for_load_state("networkidle", timeout=25000)
    launcher.tap()
    assert root.locator('[data-act="resume"]').count() == 5
    assert page.evaluate(read) == before
    print("OK reload without state changes")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        run(browser, "http://127.0.0.1:" + str(int(sys.argv[1])) + "/")
        browser.close()
