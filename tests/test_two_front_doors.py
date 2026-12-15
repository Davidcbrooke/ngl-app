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
