"""General League for families (js/family/general.js): opened with the club's General League code, Rec-style bottom tabs,
My Skills Book (ticks saved on the phone), each live page in an iframe, the no-code screen, phone layout.
The GitHub pages are route-blocked with a stub so the tests stay fast and offline-safe."""
import json
import pytest

GH = "https://davidcbrooke.github.io/GYMNASTICS-RESULTS/"
LIVE = GH + "ngl-live-league-2027.html?family=1"
PAGES = {
    "finals": LIVE + "#road",
    "league": LIVE + "#league",
    "results": GH + "RESULTS-VIEWER.HTML",
    "training": "training-league/?view=table&embed=1",   # the Training League app's table, same database as NGL Admin
}


def stub(pg):
    pg.p.route("https://davidcbrooke.github.io/**", lambda r: r.fulfill(status=200, content_type="text/html", body="<!doctype html><title>stub</title><p>stub</p>"))


def open_book(pg):
    stub(pg)
    pg.p.goto(pg.base + "?demo&family#/family/general")
    pg.p.wait_for_selector("#famPage .gen .gtick", timeout=20000)


def test_book(page):
    open_book(page)
    txt = page.p.text_content("#famPage")
    assert "My Skills Book" in txt and "SAADI Gymnastics" in txt
    for a in ["Vault", "Bars", "Beam", "Floor"]:
        assert a in txt
    assert "Squat on, jump off" in txt
    assert page.p.locator(".fr.gen .ftab").count() == 5
    assert page.p.locator(".fam-tabs a.on").inner_text() == "General League"


def test_ticks_saved_on_phone(page):
    open_book(page)
    page.p.locator("#famPage .gtick").nth(1).click()            # Silver on the first skill
    page.p.wait_for_selector("#famPage .gtick.on")
    saved = json.loads(page.p.evaluate("localStorage.getItem('nglgen-book')"))
    assert list(saved["kids"][0]["ticks"].values()) == ["s"]
    assert page.p.locator("#famPage .grow-row").first.locator(".gtick.on").count() == 2   # Silver includes Bronze
    page.p.click('#famPage [data-glevel="3"]')
    page.p.wait_for_selector("text=Upstart (or any FIG equivalent)")


@pytest.mark.parametrize("k", list(PAGES))
def test_page_iframe(page, k):
    open_book(page)
    page.p.click(f".ftab[href$='/{k}']")
    page.p.wait_for_selector("#fgFrame", timeout=10000)
    assert page.p.evaluate("location.hash") == f"#/family/general/{k}"
    assert page.p.get_attribute("#fgFrame", "src") == PAGES[k]
    assert page.p.evaluate("document.getElementById('fgFrame').getBoundingClientRect().height") >= 420


def test_no_code(page):
    stub(page)
    page.p.goto(page.base + "?demo")
    page.p.wait_for_timeout(1500)
    page.p.evaluate("localStorage.setItem('ngl.family', JSON.stringify([{code:'SAADI-R9TQ',programme:'recreational',clubName:'SAADI Gymnastics'}])); location.hash='#/family/general'")
    page.p.evaluate("import('./js/views/family.js').then(m => m.showFamily())")
    page.p.wait_for_selector('[data-gact="addcode"]', timeout=15000)
    page.p.click('[data-gact="addcode"]')
    page.p.wait_for_selector("#pcode", timeout=10000)


def test_phone(phone):
    open_book(phone)
    no_scroll = "document.documentElement.scrollWidth <= window.innerWidth"
    assert phone.p.evaluate(no_scroll)
    phone.p.click(".ftab[href$='/league']")
    phone.p.wait_for_selector("#fgFrame", timeout=10000)
    phone.p.wait_for_timeout(300)
    assert phone.p.evaluate(no_scroll)
