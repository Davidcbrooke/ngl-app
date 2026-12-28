"""Every pathway uses the same model (DESIGN.md 6a): six tabs, same names, same order. Pre-School works in full."""
import pytest

PATHWAYS = ["preschool", "schools", "recreational", "general", "performance", "university", "masters"]
TABS = ["Overview", "Teach", "Awards", "Compete", "Families", "Prices"]


@pytest.mark.parametrize("k", PATHWAYS)
def test_same_six_tabs_for_every_pathway(page, k):
    page.go(f"#/programmes/{k}", demo=True)
    assert page.p.locator("#page .sub a").all_inner_texts() == TABS


@pytest.mark.parametrize("tab", ["", "/teach", "/teach/plans", "/awards", "/compete", "/families", "/licence"])
def test_preschool_tabs_open(page, tab):
    page.go(f"#/programmes/preschool{tab}", demo="books")
    page.p.wait_for_timeout(800)
    assert "couldn’t load" not in page.p.inner_text("#page")


def test_preschool_this_week_shows_both_books(page):
    page.go("#/programmes/preschool", demo=True)
    t = page.p.wait_for_selector(".ps-week", timeout=15000).inner_text().upper()
    assert "BOOK 1" in t and "BOOK 2" in t


def test_preschool_plans_lock_by_pack(page):
    """Week 1 is a free sample; every other week and the Seasonal Pack are locked until bought in the shop."""
    page.go("#/programmes/preschool/teach/plans", demo=True)
    page.p.wait_for_selector(".ps-plan", timeout=15000)
    cards = page.p.locator(".ps-plan")
    assert cards.count() == 46
    assert "lock" not in (cards.nth(0).get_attribute("class") or "")
    assert all("lock" in (cards.nth(i).get_attribute("class") or "") for i in range(1, 46))


def test_rec_award_levels_locked_until_books_ordered(page):
    """Only Level 1's skills show; Levels 2-16 are greyed out with no skills on the page."""
    page.go("#/programmes/recreational/awards", demo=True)
    page.p.wait_for_selector("#page .card.lock", timeout=20000)
    assert page.p.locator("[data-act=rec-sheet]").count() == 1
    assert page.p.locator("#page .card.lock").count() == 18 and page.p.locator("#page .card.lock li").count() == 0


def test_preschool_planner_and_twenty_medals(page):
    page.go("#/programmes/preschool/teach", demo="books")
    page.p.wait_for_selector(".ps-det", timeout=15000)
    assert page.p.locator(".ps-term").count() == 3
    page.route("#/programmes/preschool/awards")
    page.p.wait_for_selector(".ps-m", timeout=15000)
    assert page.p.locator(".ps-m").count() == 20


def test_preschool_family_link_holds_plan(page):
    page.go("#/programmes/preschool/families", demo="books")
    link = page.p.wait_for_selector("#psLink", timeout=15000).input_value()
    # the one NGL app: the club's Pre-School code when it has one, otherwise the term plan travels in the link
    assert link.startswith(page.base) and ("?code=" in link or "?p=" in link)


def test_preschool_no_licence_fee_for_new_club(account):
    """No licence fees (11 Dec 2026): a new club sees no bands to buy, the passport price, and can add every pack."""
    pg = account["page"]
    pg.route("#/programmes/preschool/licence")
    pg.p.wait_for_selector("text=/buy books, unlock the tools/i", timeout=15000)
    t = pg.p.inner_text("#page")
    assert pg.p.locator("[data-act=ps-buy]").count() == 0 and "Pre-School passports" in t and "£4 each" in t
    assert pg.p.locator("[data-act=ps-pack]").count() >= 3
    assert "Available once your licence is live" not in t


# ---------- the book gateway (js/gate.js, 15 Dec 2026) ----------
LOCKED = ["preschool/teach", "preschool/families", "schools/teach/secondary", "schools/compete", "schools/families", "recreational/families"]


def test_new_club_sees_every_tool_locked(account):
    """A real new club with no orders: every tool shows the lock and the shop button, and My club shows only the General League code (open to every club since 24 Dec 2026, for results)."""
    pg = account["page"]
    for r in LOCKED:
        pg.route("#/programmes/" + r)
        pg.p.wait_for_selector(f"#page [data-gate={r.split('/')[0]}]", timeout=20000)
        assert pg.p.locator("#page [data-gate] a[href='#/shop']").count() == 1, r
    pg.route("#/club")
    pg.p.wait_for_function("document.querySelectorAll('#page [data-gate]').length === 3", timeout=30000)
    assert pg.p.locator("#page [data-act=fam-qr]").count() == 1


def test_new_club_keeps_rotation_planner_and_open_pages(account):
    pg = account["page"]
    for r in ("#/tools/rotation", "#/programmes/schools/teach/profit", "#/programmes/general/compete", "#/programmes/general/teach"):
        pg.route(r)
        assert pg.p.locator("#page [data-gate]").count() == 0 and "Buy books to unlock" not in pg.p.inner_text("#page"), r


def test_books_open_the_tools_and_family_codes(page):
    page.go("#/club", demo="books")
    page.p.wait_for_function("document.querySelectorAll('#page [data-act=fam-qr]').length === 4", timeout=20000)
    for r in LOCKED:
        page.route("#/programmes/" + r)
        assert page.p.locator("#page [data-gate]").count() == 0, r


def test_only_a_paid_book_order_unlocks(page):
    """Paid or sent, and the pathway's own book: not an unpaid order, not medals, not another pathway's book."""
    page.go("#/home", demo=True)
    got = page.p.evaluate("""async () => { const {bought} = await import('./js/gate.js'), o = (status, k) => [{status, lines: [{k, qty: 1}]}];
      return [bought(o('paid', 'recbook'), 'recreational'), bought(o('sent', 'pspass'), 'preschool'), bought(o('awaiting-payment', 'recbook'), 'recreational'),
        bought(o('on-hold', 'recbook'), 'recreational'), bought(o('paid', 'recmedal'), 'recreational'), bought(o('paid', 'recbook'), 'general'), bought([{status: 'paid'}], 'general'), bought([], 'schools')]; }""")
    assert got == [True, True, False, False, False, False, False, False]


# ---------- Recreational ----------
@pytest.mark.parametrize("tab", ["", "/teach", "/teach/plan", "/teach/warmups", "/teach/setup", "/teach/rotations", "/teach/club", "/awards", "/compete", "/families", "/licence"])
def test_recreational_tabs_open(page, tab):
    page.go(f"#/programmes/recreational{tab}", demo="books")
    page.p.wait_for_timeout(1500)
    t = page.p.inner_text("#page")
    assert "couldn’t load" not in t and "PROGRAMMES" in page.p.inner_text("#page h1").upper()


def test_recreational_lesson_plan_ladder(page):
    """Fortnight → apparatus → set-up photos → skill ladder, with the four rungs."""
    page.go("#/programmes/recreational/teach/plan", demo="books")
    page.p.click("[data-act=rec-block] >> nth=0", timeout=20000)
    page.p.click("[data-act=rec-piece] >> nth=0")
    page.p.wait_for_selector(".setgrid img[src]", timeout=15000)          # set-up photos load
    page.p.click("[data-act=rec-pstep][data-v=ladder]")
    page.p.wait_for_function("document.querySelector('#page').innerText.toUpperCase().includes('BEGINNER')", timeout=15000)
    t = page.p.inner_text("#page").upper()
    assert "BEGINNER" in t and "ADVANCED" in t and "STATION 1" in t


def test_recreational_run_your_class(page):
    page.go("#/programmes/recreational/teach", demo="books")
    page.p.click("[data-act=rec-run-set][data-k=cls] >> nth=0", timeout=20000)          # the class's own rotation order and times
    page.p.click("[data-act=rec-run-set][data-k=gi] >> nth=0")
    page.p.click("[data-act=rec-run-start]")
    page.p.wait_for_selector(".stephead >> text=Warm-up", timeout=10000)
    page.p.click("[data-act=rec-run-next]")
    page.p.wait_for_function("(document.querySelector('.stephead') || {innerText: ''}).innerText.toUpperCase().includes('ROTATE TO')", timeout=15000)


def test_recreational_competition_routines(page):
    page.go("#/programmes/recreational/compete", demo=True)
    page.p.wait_for_selector("text=Routines by level", timeout=20000)
    assert page.p.locator(".kick").count() == 4          # Ruby, Pink, Teal, Indigo


def test_recreational_new_club_has_no_licence_fee(account):
    pg = account["page"]
    pg.route("#/programmes/recreational/licence")
    pg.p.wait_for_selector("text=/buy books, unlock the tools/i", timeout=20000)
    t = pg.p.inner_text("#page")
    assert pg.p.locator("[data-act=rec-buy]").count() == 0 and "Recreational award books" in t and "£4 each" in t


# ---------- Schools ----------
@pytest.mark.parametrize("tab", ["", "/teach", "/teach/secondary", "/teach/profit", "/awards", "/compete", "/families", "/licence"])
def test_schools_tabs_open(page, tab):
    page.go(f"#/programmes/schools{tab}", demo="books")
    page.p.wait_for_timeout(1200)
    assert "couldn’t load" not in page.p.inner_text("#page")


def test_schools_profit_planner_updates(page):
    page.go("#/programmes/schools/teach/profit", demo=True)
    page.p.wait_for_selector("#pl_out .stat", timeout=15000)
    before = page.p.inner_text("#pl_out .stat >> nth=0")
    page.p.fill("#pl_form [data-k=o2Fee]", "12")
    page.p.wait_for_timeout(300)
    assert page.p.inner_text("#pl_out .stat >> nth=0") != before


def test_schools_secondary_planner_builds_lessons(page):
    page.go("#/programmes/schools/teach/secondary", demo="books")
    t = page.p.wait_for_selector("#sec_out", timeout=15000).inner_text()
    assert "Lesson 1" in t and "Assessment" in t


def test_schools_overview_lists_schools(page):
    page.go("#/programmes/schools", demo=True)
    t = page.p.wait_for_selector("text=Redbourn Primary School", timeout=15000)
    assert "305" in page.p.inner_text("#page")          # 140 + 165 children


def test_schools_new_club_has_no_licence_fee(account):
    pg = account["page"]
    pg.route("#/programmes/schools/licence")
    pg.p.wait_for_selector("text=/buy books, unlock the tools/i", timeout=20000)
    t = pg.p.inner_text("#page")
    assert pg.p.locator("[data-act=sch-buy]").count() == 0 and "Schools Awards Books" in t and "£3 each" in t


# ---------- General League ----------
@pytest.mark.parametrize("tab", ["", "/teach", "/awards", "/compete", "/families", "/licence"])
def test_general_tabs_open(page, tab):
    page.go(f"#/programmes/general{tab}", demo="books")
    page.p.wait_for_timeout(1200)
    assert "couldn’t load" not in page.p.inner_text("#page")


def test_general_rules_switch_gender_and_level(page):
    page.go("#/programmes/general/compete", demo=True)
    page.p.click("[data-act=gl-gender][data-v=boys]", timeout=15000)
    page.p.click("[data-act=gl-level][data-v='3']")
    page.p.wait_for_function("(() => { const i = document.querySelector('figure img'); return i && /general-mag\/page-05\.jpg$/.test(i.getAttribute('src') || ''); })()", timeout=15000)
    imgs = page.p.locator("figure img").evaluate_all("els => els.map(e => e.getAttribute('src'))")
    assert all("general-mag/page-0" in s for s in imgs) and imgs[0].endswith("page-05.jpg")


def test_general_skills_book_total(page):
    page.go("#/programmes/general/awards", demo=True)
    page.p.click('[data-act=gl-batch][data-q="200"]', timeout=15000)
    assert "Total £582" in page.p.inner_text("#glTotal")       # 200 x £2.85 + £12 postage
    page.p.click('[data-act=gl-qty][data-d="-1"]')
    assert "Total £462" in page.p.inner_text("#glTotal")       # back to 150 at £3


def test_general_family_qr(page):
    page.go("#/programmes/general/families", demo="books")
    page.p.wait_for_selector("#glQR svg", timeout=15000)
