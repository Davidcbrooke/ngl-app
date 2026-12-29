"""BG or non-BG club (js/affiliation.js): asked at sign-up, counted in NGL Admin > Clubs.
The real sign-up uses the separate TEST database (?db=test) and a made-up example.com address; the login is deleted at the end."""
import secrets
import pytest
from conftest import Page


def open_form(pg):
    pg.p.goto(pg.base + "?db=test#register")
    pg.p.wait_for_selector("#authRoot #contact", timeout=20000)


def test_sign_up_form_asks_bg_or_non_bg(page):
    open_form(page); p = page.p
    assert p.locator("[name=aff]:checked").count() == 0                       # the club has to answer
    assert not p.is_visible("#bg") and not p.is_visible("#affBody")
    p.check("[name=aff][value=bg]")
    assert p.is_visible("#bg") and not p.is_visible("#affBody")
    p.check("[name=aff][value=non]")
    assert p.is_visible("#affBody") and not p.is_visible("#bg") and not p.is_visible("#affOther")
    assert p.eval_on_selector_all("#affBody option", "o => o.map(x => x.value)") == ["", "Independent", "IGA", "NGA", "Other"]
    p.select_option("#affBody", "Other"); assert p.is_visible("#affOther")
    p.select_option("#affBody", "NGA"); assert not p.is_visible("#affOther")


def test_form_cannot_be_sent_without_an_answer(page):
    open_form(page); p = page.p
    valid = lambda: p.eval_on_selector("#f", "f => f.checkValidity()")
    for sel, v in (("#name", "X"), ("#contact", "X"), ("#email", "x@example.com"), ("#pw", "12345678")):
        p.fill(sel, v)
    assert not valid()
    p.check("[name=aff][value=bg]"); assert valid()
    p.check("[name=aff][value=non]"); assert not valid()                       # must say which
    p.select_option("#affBody", "Independent"); assert valid()


def test_sign_up_form_fits_a_phone(phone):
    open_form(phone); p = phone.p
    p.check("[name=aff][value=non]"); p.select_option("#affBody", "Other")
    assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert all(b["height"] >= 44 for b in (x.bounding_box() for x in p.locator(".aff-opt").all()))


def test_non_bg_club_is_saved(browser, base_url):
    pg = Page(browser, base_url); p = pg.p
    email, pw = f"autotest-{secrets.token_hex(4)}@example.com", "Test-" + secrets.token_hex(8)
    saved = """async () => { const m = await import('./js/firebase.js'), {fs, A, D} = await m.fb();
        const d = (await fs.getDocFromServer(fs.doc(D, 'clubs', A.currentUser.uid))).data(); return [d.affiliation, d.affiliationOther, d.bgNumber]; }"""
    open_form(pg)
    assert p.evaluate("async () => (await import('./js/config.js')).FIREBASE.projectId") == "ngl-club-hub-test"
    try:
        for sel, v in (("#name", "AUTOTEST Non-BG Club"), ("#contact", "Auto Test"), ("#email", email), ("#pw", pw)):
            p.fill(sel, v)
        p.check("[name=aff][value=non]"); p.select_option("#affBody", "Other"); p.fill("#affOther", "Test Body")
        p.click("#f button"); p.wait_for_selector("#page h1", timeout=20000)
        assert p.evaluate(saved) == ["Other", "Test Body", ""]
    finally:
        p.evaluate("""async ([e, p]) => { const m = await import('./js/firebase.js'), {auth, A} = await m.fb();
            try { await auth.signInWithEmailAndPassword(A, e, p); } catch (_) {} if (A.currentUser) await A.currentUser.delete(); }""", [email, pw])
        pg.close()


def test_admin_counts_and_finds_non_bg_clubs(page):
    page.go("#/admin/clubs", demo=True); p = page.p
    p.wait_for_selector("#admClubs")
    assert "Non-BG clubs: 1 (IGA 1)" in p.inner_text("#page")
    row = p.locator("#admClubs tr.c", has_text="Riverside Gym Academy")
    assert row.locator(".pill").inner_text() == "Non-BG: IGA"
    p.fill("#admFind", "non-bg"); p.wait_for_timeout(400)
    assert p.locator("#admClubs tr.c:visible").count() == 1
