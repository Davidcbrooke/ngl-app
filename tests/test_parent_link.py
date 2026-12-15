"""The website's Parent Login (?parent): always the parent side, never the Club Hub; every programme asks for its code."""
import json
import pytest


def test_code_screen_first(page):
    page.p.goto(page.base + "?demo&parent")                 # ?demo is a logged-in club: the parent link must still win
    page.p.wait_for_selector("#pcode", timeout=20000)
    assert page.p.evaluate("document.querySelector('.app').hidden")


def test_code_opens_only_its_programme_and_stays(page):
    page.p.goto(page.base + "?demo&parent")
    page.p.fill("#pcode", "SAADI-7K4P")
    page.p.click("#pf button")
    page.p.wait_for_selector("text=Welcome to NGL Schools", timeout=15000)
    page.p.reload()                                          # a refresh stays on the family side
    page.p.wait_for_selector("text=Welcome to NGL Schools", timeout=15000)
    page.p.goto(page.base + "?demo&parent#/family/recreational")
    page.p.wait_for_selector("[data-nocode]", timeout=15000)


@pytest.mark.parametrize("prog,own", [("preschool", "general"), ("schools", "general"), ("recreational", "general"), ("general", "schools")])
def test_no_code_asks_for_it(page, prog, own):
    code = {"general": "SAADI-G4LT", "schools": "SAADI-7K4P"}[own]
    page.p.goto(page.base + "?demo")
    page.p.wait_for_selector("#page h1", timeout=20000)
    page.p.evaluate("v => localStorage.setItem('ngl.family', v)", json.dumps([{"code": code, "programme": own, "clubName": "SAADI"}]))
    page.p.goto(page.base + f"?demo&parent=1#/family/{prog}")
    b = page.p.wait_for_selector("[data-nocode], [data-gact=addcode]", timeout=15000)
    assert "Enter your club" in page.p.text_content("#famPage h1")
    b.click()
    page.p.wait_for_selector("#pcode", timeout=10000)


def test_wrong_code_stays_out(page):
    page.p.goto(page.base + "?demo&parent")
    page.p.fill("#pcode", "NOPE-1234")
    page.p.click("#pf button")
    page.p.wait_for_function("document.querySelector('#perr').textContent.includes('couldn')", timeout=15000)
    assert page.p.evaluate("document.querySelector('.app').hidden")


def test_back_to_club(page):
    page.p.goto(page.base + "?demo&parent")
    page.p.click("[data-fam=switch]")
    page.p.wait_for_selector("#page h1", timeout=20000)      # the logged-in club gets its Club Hub back
    assert "parent" not in page.p.evaluate("location.search")


def test_signed_out_family_address_asks_for_code(page):
    page.p.goto(page.base + "?db=test#/family/schools")      # real sign-in mode, nobody logged in
    page.p.wait_for_selector("[data-nocode]", timeout=20000)


def test_home_welcome_and_tabs_in_order(page):
    page.p.goto(page.base + "?demo&parent")
    page.p.wait_for_selector(".fh #pcode", timeout=20000)
    tabs = [t.strip() for t in page.p.locator(".fam-tabs a").all_inner_texts()]
    assert tabs == ["Home", "Pre-School", "Schools", "Recreational", "General League"]
    assert page.p.locator(".fam-tabs a svg").count() == 4      # all locked until a code is entered
    page.p.fill("#pcode", "SAADI-G4LT")
    page.p.click("#pf button")
    page.p.wait_for_selector("#famPage .gen .gtick", timeout=15000)
    assert page.p.locator(".fam-tabs a svg").count() == 3
    page.p.click(".fam-tabs a >> nth=0")
    page.p.wait_for_selector(".fh-go.open", timeout=10000)
    assert page.p.locator(".fh-go.open").count() == 1


def test_home_fits_a_phone(phone):
    phone.p.goto(phone.base + "?demo&parent")
    phone.p.wait_for_selector(".fh #pcode", timeout=20000)
    assert phone.p.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
