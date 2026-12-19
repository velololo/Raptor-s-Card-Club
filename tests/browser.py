"""Optional acceptance test. Use a disposable local SillyTavern after initial setup."""
import json
import os
import shutil
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright


def run(browser, url, mobile=False):
    viewport = {"width": 390, "height": 844} if mobile else {"width": 1200, "height": 840}
    page = browser.new_page(viewport=viewport, has_touch=True, is_mobile=mobile)
    page.set_default_timeout(12000)
    logs = []
    page.on("console", lambda m: logs.append(m.text) if "[RaptorCardClub]" in m.text else None)
    page.goto(url)
    wand = page.locator("#extensionsMenu > #rcc-wand")
    settings = page.locator("#extensions_settings > #rcc-settings, #extensions_settings2 > #rcc-settings")
    wand.wait_for(state="attached")
    settings.wait_for(state="attached")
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

    def launch(menu=True):
        if menu:
            page.locator("#extensionsMenuButton").tap()
            control = wand
        else:
            page.locator("#extensions-settings-button > .drawer-toggle .drawer-icon").tap()
            control = settings
        control.wait_for()
        control.scroll_into_view_if_needed()
        assert control.get_by_text("Raptor's Card Club", exact=True).count() == 1
        if os.environ.get("RCC_SCREENSHOTS"):
            page.wait_for_timeout(350)
            snapshot(("mobile-" if mobile else "desktop-") + ("wand" if menu else "settings"))
        control.tap()
        root.locator("dialog[open]").wait_for()
        assert root.count() == 1
        assert root.evaluate("el => el.shadowRoot.querySelector('dialog').matches(':modal')")
        assert root.locator(".family-open").count() == 3
        check()

    initial = context()
    assert json.loads(initial)[2:] == [None, None, "no_connection"]
    assert wand.count() == settings.count() == 1
    assert any("Инициализация завершена" in line for line in logs), logs
    launch()
    snapshot("mobile-club" if mobile else "club")
    act("close")
    page.locator("#extensionsMenu").wait_for(state="hidden")
    launch(menu=False)
    page.keyboard.press("Escape")
    root.locator("dialog").wait_for(state="hidden")
    if page.locator("#rm_extensions_block").is_visible():
        page.locator("#extensions-settings-button > .drawer-toggle .drawer-icon").tap()
    assert context() == initial
    assert not issues, issues
    print("OK wand, settings, Shadow DOM, dialog, no active chat", viewport, flush=True)
    if mobile:
        page.close()
        return
    launch()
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
        launch()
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
    wand.wait_for(state="attached")
    page.wait_for_load_state("networkidle", timeout=25000)
    launch()
    assert root.locator('[data-act="resume"]').count() == 5
    assert page.evaluate(read) == before
    print("OK reload without state changes")

    # Use the actual installed module URL even if the extension directory was renamed.
    script = root.evaluate("""el => new URL('../index.js', el.shadowRoot.querySelector('link').href).href""")
    page.evaluate("""async src => {
        const extension = await import(src)
        extension.deactivate()
        extension.deactivate()
    }""", script)
    assert wand.count() == settings.count() == root.count() == 0
    page.evaluate("""async src => {
        const extension = await import(src)
        extension.activate()
        extension.activate()
    }""", script)
    assert wand.count() == settings.count() == 1
    launch()
    act("close")
    assert page.evaluate(read) == before
    print("OK deactivate and repeat activation")

    # Exercise delayed menu creation and the alternate settings column in an isolated document.
    page.evaluate("""() => {
        const frame = document.createElement('iframe')
        frame.id = 'entry-test'
        document.body.append(frame)
    }""")
    frame = page.frame_locator("#entry-test")
    frame.locator("body").evaluate("""async (body, src) => {
        const extension = await import(src)
        body.innerHTML = '<div id="extensions_settings2"></div>'
        await new Promise(resolve => setTimeout(resolve, 0))
        body.insertAdjacentHTML('beforeend', '<div id="extensionsMenu"></div>')
        extension.activate()
    }""", script)
    frame.locator('#extensions_settings2 > #rcc-settings').wait_for(state="attached")
    frame.locator('#extensionsMenu > #rcc-wand').wait_for(state="attached")
    assert frame.locator("button").count() == 2
    print("OK delayed hosts and settings fallback")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        url = "http://127.0.0.1:" + str(int(sys.argv[1])) + "/"
        run(browser, url, mobile=True)
        run(browser, url)
        browser.close()
