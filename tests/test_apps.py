"""Apps Store (#/apps): the club's and coaches' apps, and the parent codes with link, QR poster and message.
Also the switch-over: the Club Hub, the parents' app and NGL Admin's hub use the Training League app, not the old page."""


def test_apps_page_locked(page):
    """No books bought yet: every programme shows the lock and a Buy books button, and the coaches' apps are still there."""
    page.go("#/apps", demo=True)
    assert page.p.locator(".apps-fam .row[data-gate]").count() >= 1
    assert page.p.locator('.apps-fam a[href="#/shop"]').count() >= 1
    assert page.p.locator(".apps-card").count() == 2


def test_apps_page_unlocked(page):
    page.go("#/apps", demo="books")
    t = page.p.inner_text("#page")
    assert page.p.inner_text("#page h1").upper() == "APPS STORE"
    for s in ["For your club and coaches", "NGL Club Hub", "Training League", "For your parents", "NGL Family Hub"]:
        assert s.upper() in t.upper(), s
    tl = page.p.locator('#page a:has-text("Open")').first.get_attribute("href")
    assert tl.endswith("/training-league/")
    # one row per unlocked programme, each with link, QR poster and message
    rows = page.p.locator(".apps-fam .row:not([data-gate])")
    assert rows.count() >= 1
    assert rows.first.locator('button:has-text("Copy message")').count() == 1
    assert rows.first.locator('button:has-text("QR poster")').count() == 1


def test_apps_copy_message_and_qr(page):
    page.ctx.grant_permissions(["clipboard-read", "clipboard-write"])
    page.go("#/apps", demo="books")
    page.p.locator('#appsGeneral button:has-text("Copy message")').first.click()
    assert "Message copied" in page.toast()
    msg = page.p.evaluate("navigator.clipboard.readText()")
    assert "?code=" in msg and "club code" in msg and "National League Table" in msg
    page.p.locator('.apps-card button:has-text("QR code")').nth(1).click()
    m = page.p.wait_for_selector(".modal", timeout=15000)
    assert "NGL TRAINING LEAGUE" in m.inner_text().upper() and "training-league/" in m.inner_text()


def test_apps_in_menu_and_from_home_and_my_club(page):
    page.go("#/home", demo=True)
    assert page.p.locator('#nav a[href="#/apps"]').count() == 1
    assert page.p.locator('.check a[href="#/apps"]').count() == 1
    page.route("#/club")
    assert page.p.locator('#page a[href="#/apps"]').count() >= 1


def test_general_training_league_uses_the_app(page):
    page.go("#/programmes/general/teach", demo=True)
    t = page.p.inner_text("#page")
    assert "Email your videos" not in t and "Open the app" in t
    assert page.p.locator('#page a[href^="mailto:"]').count() == 0
    src = page.p.get_attribute('#page iframe[title="Training League table"]', "src")
    assert src.endswith("/training-league/?view=table&embed=1")


def test_training_league_table_only_view(page, base_url):
    page.p.goto(base_url + "training-league/?view=table&embed=1")
    page.p.wait_for_selector("#app h1", timeout=15000)
    assert "LEAGUE TABLE" in page.p.inner_text("#app h1").upper()
    assert not page.p.is_visible(".ftabbar") and not page.p.is_visible(".fam-top")
    assert page.p.locator(".tiles").count() == 0    # no filming in table-only view


def test_every_club_gets_a_results_code_without_buying_books(account, browser, base_url):
    """A real new club with no orders: its General League code is on the Apps Store page, and the link in it opens results for a parent."""
    p = account["page"]
    p.route("#/apps")
    p.p.wait_for_selector("#appsGeneral", timeout=20000)
    msg = p.p.input_value("#appsMsg")
    code = msg.split("enter our club code: ")[1].split()[0]
    assert code in p.p.inner_text("#appsGeneral b") and "?code=" + code in msg
    assert p.p.locator(".apps-fam .row[data-gate]").count() == 3      # the other programmes still open with books
    c = browser.new_context(viewport={"width": 390, "height": 844})
    q = c.new_page()
    q.goto(base_url + "?db=test&parent&code=" + code)
    q.wait_for_function("(localStorage.getItem('ngl.family') || '').includes('general')", timeout=20000)
    q.goto(base_url + "results/2027.html?db=test")
    assert "Ava Sample" in q.evaluate("async () => (await fetch('https://raw.githubusercontent.com/Davidcbrooke/GYMNASTICS-RESULTS/main/autotest.json')).text()")
    assert q.locator("#resultsLocked").count() == 0
    c.close()


def test_apps_page_fits_a_phone(phone):
    phone.go("#/apps", demo=True)
    phone.p.wait_for_selector("#appsGeneral", timeout=15000)
    assert phone.p.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
