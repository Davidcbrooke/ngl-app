"""Results are behind the code: the results pages show results only from the database (or made-up samples in ?demo), never from
the public GitHub repo, and show nothing without a General League code or a club login."""
import json

PUBLIC = ("raw.githubusercontent.com", "api.github.com")


def watch(pg):
    seen = []
    pg.p.on("request", lambda r: seen.append(r.url) if any(h in r.url for h in PUBLIC) else None)
    return seen


def test_sample_results_show_and_nothing_comes_from_github(page):
    seen = watch(page)
    for url, words in (("results/2026.html?demo", ["Sample Gymnastics", "Ava Sample"]), ("results/2027.html?demo#league", ["Sample Gymnastics", "Ava Sample"])):
        page.p.goto(page.base + url)
        page.p.wait_for_function("w => w.every(x => document.body.innerText.includes(x))", arg=words, timeout=20000)
        assert page.p.locator("#resultsLocked").count() == 0
    assert seen == []


def test_no_code_no_results(page):
    seen = watch(page)
    for url in ("results/2026.html?db=test", "results/2027.html?db=test", "results/performance-2027.html?db=test"):
        page.p.goto(page.base + url)
        page.p.wait_for_selector("#resultsLocked >> text=Enter your club’s code", timeout=20000)
    page.p.evaluate("v => localStorage.setItem('ngl.family', v)", json.dumps([{"code": "SAADI-7K4P", "programme": "schools"}]))
    page.p.goto(page.base + "results/2027.html?db=test")           # a code for another programme doesn't open them
    page.p.wait_for_selector("#resultsLocked >> text=Enter your club’s code", timeout=20000)
    page.p.evaluate("localStorage.removeItem('ngl.family')")
    assert seen == []


def test_club_hub_and_family_app_use_the_locked_pages(page):
    page.p.goto(page.base + "?demo#/competitions/results/2026")
    assert page.p.get_attribute("#page iframe", "src", timeout=20000) == "results/2026.html?family=1&demo"
    page.p.frame_locator("#page iframe").locator("text=Ava Sample").first.wait_for(timeout=20000)


def test_performance_league_page_is_locked_and_read_only(page):
    seen = watch(page)
    page.p.goto(page.base + "results/performance-2027.html?demo")
    page.p.wait_for_selector("text=/No results yet/", timeout=20000)
    assert page.p.locator("#resultsLocked").count() == 0 and seen == []


def test_old_family_page_sends_people_to_the_app(page):
    page.p.goto(page.base + "family/general/")
    page.p.wait_for_url("**club.nationalgymnasticsleague.co.uk/**", timeout=20000, wait_until="commit")
