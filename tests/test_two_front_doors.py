"""The website's two menu links: Club Login (?club) always opens the club side, Parent Login (?parent) always opens the
family side, whoever is logged in and whatever is remembered on the device."""
import json

SAVED = json.dumps([{"code": "SAADI-R9TQ", "programme": "recreational", "clubName": "SAADI Gymnastics",
                     "doc": {"link": True, "programme": "recreational", "status": "active"}}])   # 'link' codes aren't looked up


def remember_parent(p):
    p.evaluate("v => { localStorage.setItem('ngl.family', v); localStorage.setItem('ngl.who', 'parent'); }", SAVED)


def at_family(p):
    p.wait_for_selector(".fh", timeout=20000)
    assert p.evaluate("document.querySelector('.app').hidden")


def test_signed_out_parent_device(page):
    p, b = page.p, page.base + "?db=test"
    p.goto(b)
    p.wait_for_selector("#authRoot h1", timeout=20000)
    remember_parent(p)
    for _ in range(2):
        p.goto(b + "&club")
        p.wait_for_selector("#authRoot #pw", timeout=20000)      # the club login, not the family app
        assert p.inner_text("#authRoot h1").lower() == "club hub"
        p.goto(b + "&parent")
        at_family(p)
    p.goto(b + "#register")
    p.wait_for_selector("#authRoot #contact", timeout=20000)


def test_logged_in_to_both(account):
    p, b = account["page"].p, account["page"].base + "?db=test"
    remember_parent(p)
    try:
        for _ in range(2):
            p.goto(b + "&parent")
            at_family(p)
            p.goto(b + "&club")
            p.wait_for_selector("#page h1", timeout=20000)        # straight into the Club Hub, still logged in
            assert not p.evaluate("document.querySelector('.app').hidden")
            assert p.locator(".fam").count() == 0
        p.goto(b + "&parent#/family/recreational")
        p.wait_for_selector(".fam", timeout=20000)
        p.goto(b + "&club")                                       # from inside a family page too
        p.wait_for_selector("#page h1", timeout=20000)
    finally:
        p.evaluate("localStorage.removeItem('ngl.family'); localStorage.removeItem('ngl.who')")
        p.goto(b + "#/home")
        p.wait_for_selector("#page h1", timeout=20000)


def test_club_link_ignores_waiting_family_code(page):
    p, b = page.p, page.base + "?db=test"
    p.goto(b)
    p.wait_for_selector("#authRoot h1", timeout=20000)
    p.evaluate("localStorage.setItem('ngl.pending', '?code=SAADI-R9TQ')")
    p.goto(b + "&club")
    p.wait_for_selector("#authRoot #pw", timeout=20000)


# The download page is skipped in automated tests (navigator.webdriver), so these two visit as a real person's browser does.
REAL = "Object.defineProperty(Navigator.prototype, 'webdriver', {get: () => false})"
IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"


def test_register_link_opens_the_form_for_a_new_visitor(browser, base_url):
    for kw in ({}, {"user_agent": IPHONE, "viewport": {"width": 390, "height": 844}}):
        ctx = browser.new_context(service_workers="block", **kw)
        ctx.add_init_script(REAL)
        p = ctx.new_page()
        p.goto(base_url + "?db=test#register")
        p.wait_for_selector("#authRoot #contact", timeout=20000)
        assert p.locator(".land").count() == 0
        ctx.close()


def test_download_page_log_in_button_works_with_a_hash(browser, base_url):
    for hash_ in ("#/competitions", ""):
        ctx = browser.new_context(service_workers="block")
        ctx.add_init_script(REAL)
        p = ctx.new_page()
        p.goto(base_url + "?db=test" + hash_)
        p.click(".land-login", timeout=20000)
        p.wait_for_selector("#authRoot .auth", timeout=20000)
        assert p.locator(".land").count() == 0
        ctx.close()


def test_website_links_skip_the_download_page_for_a_new_visitor(browser, base_url):
    # "Find out more & reserve places", Club Support's "Log in to the NGL Club Hub" and the Judging Portal (27 Dec 2026)
    for kw in ({}, {"user_agent": IPHONE, "viewport": {"width": 390, "height": 844}}):
        for hash_, sel in (("#book-general", "#authRoot #contact"), ("#support", "#authRoot #pw"), ("#/judge", "text=Judging Pathway")):
            ctx = browser.new_context(service_workers="block", **kw)
            ctx.add_init_script(REAL)
            p = ctx.new_page()
            p.goto(base_url + "?db=test" + hash_)
            p.wait_for_selector(sel, timeout=20000)
            assert p.locator(".land").count() == 0
            if hash_ == "#support":
                assert p.locator("#contact").count() == 0      # the login, not the sign-up form
            ctx.close()


def test_website_links_open_the_right_page_when_logged_in(account):
    p, b = account["page"].p, account["page"].base + "?db=test"
    for hash_, want in (("#book-general", "#/competitions"), ("#support", "#/better")):
        p.goto("about:blank")
        p.goto(b + hash_)
        p.wait_for_selector("#page h1", timeout=20000)
        assert p.evaluate("location.hash") == want
    p.goto(b + "#/home")
    p.wait_for_selector("#page h1", timeout=20000)
