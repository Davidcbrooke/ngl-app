"""Every screen opens, with no errors, on a laptop and a phone (sample data)."""
import pytest

ROUTES = {
    "#/home": "WELCOME",
    "#/competitions": "COMPETITIONS", "#/competitions/places": "COMPETITIONS",
    "#/competitions/music": "COMPETITIONS", "#/competitions/results": "COMPETITIONS",
    "#/rules": "RULES & RESOURCES",
    "#/programmes": "PROGRAMMES", "#/programmes/preschool": "PROGRAMMES", "#/programmes/masters": "PROGRAMMES",
    "#/shop": "SHOP & ORDERS", "#/shop/orders": "SHOP & ORDERS", "#/shop/orders/ORD-R2M6F": "ORD-R2M6F",
    "#/groupbuy": "GROUP BUYING", "#/better": "BE BETTER", "#/better/coach": "BE BETTER",
    "#/apps": "APPS STORE", "#/club": "MY CLUB", "#/help": "HELP", "#/help/level": "HELP",
}


@pytest.mark.parametrize("hash_,title", ROUTES.items())
def test_every_screen_opens(page, hash_, title):
    page.go(hash_, demo=True)
    assert title in page.p.inner_text("#page h1").upper()


def test_signed_out_shows_club_or_parent(page):
    page.go("#/home")
    assert "WELCOME" in page.p.inner_text("#authRoot h1").upper()
    assert page.p.is_hidden(".app")
    page.p.click("[data-who=club]")
    assert "CLUB HUB" in page.p.inner_text("#authRoot h1").upper()
    page.p.click("[data-parent]")
    page.p.wait_for_selector("#pcode", timeout=5000)
    assert "PARENT" in page.p.inner_text("#authRoot h1").upper()


def test_download_page(page):
    page.p.goto(page.base + "?gate")
    page.p.wait_for_selector(".land", timeout=20000)
    t = page.p.inner_text(".land").upper()
    assert "DOWNLOAD THE APP" in t and "IPHONE" in t and "ANDROID" in t
    page.p.click("[data-land=os][data-v=ios]")
    assert "Add to Home Screen" in page.p.inner_text(".land")
    page.p.click("[data-land=os][data-v=android]")
    assert "Install app" in page.p.inner_text(".land")
    page.p.click("[data-land=os][data-v=pc]")
    assert "Pin to taskbar" in page.p.inner_text(".land") or "Add to Dock" in page.p.inner_text(".land")
    assert "COMPUTER" in page.p.inner_text(".land").upper()


def test_download_page_log_in(page):
    # Links from social posts open in the phone's browser, not the installed app: signed-up clubs must be able to log in
    page.p.goto(page.base + "?db=test&gate")
    page.p.wait_for_selector(".land-login", timeout=20000)
    assert "LOG IN" in page.p.inner_text(".land-login").upper()
    page.p.click(".land-login")
    page.p.wait_for_selector("[data-who=club]", timeout=20000)
    assert "gate" not in page.p.url and "db=test" in page.p.url
    assert page.p.evaluate("localStorage.getItem('ngl.browser')") == "1"


def test_seven_menu_items_in_order(page):
    page.go(demo=True)
    labels = [t.strip() for t in page.p.locator("#nav a:not(.admin-link) span:first-of-type").all_inner_texts()]
    assert labels == ["Home", "Competitions", "Rules & resources", "Programmes", "Judging", "Rotation Planner", "Shop & orders", "Group Buying", "Be Better", "Apps Store", "My club", "Help"]


def test_search_finds_rules(page):
    page.go(demo=True)
    page.p.keyboard.press("/")
    page.p.keyboard.type("rules")
    results = page.p.locator("#res a").all_inner_texts()
    assert any("Girls Rules" in r for r in results) and any("MAG" in r for r in results)


def test_receipt_opens_for_paid_order(page):
    page.go("#/shop/orders/ORD-K3M7Q", demo=True)
    page.p.click("[data-act=invoice]")
    r = page.p.wait_for_selector(".inv").inner_text()
    assert "RECEIPT" in r.upper() and "Company no. 10702099" in r


def test_unpaid_order_only_offers_finish_payment(page):
    page.go("#/shop/orders/ORD-R2M6F", demo=True)
    assert page.p.locator("[data-act=pay]").count() == 1
    assert page.p.locator("[data-act=invoice]").count() == 0


@pytest.mark.parametrize("hash_", ["#/home", "#/shop", "#/shop/orders", "#/shop/orders/ORD-R2M6F", "#/shop/orders/ORD-K3M7Q", "#/help"])
def test_no_bank_details_anywhere(page, hash_):
    """Pay at checkout only (agreed 25 Nov 2026): no sort codes, account numbers or "bank transfer"."""
    page.go(hash_, demo=True)
    text = page.p.inner_text("body").lower()
    assert "60-84-64" not in text and "93416867" not in text and "bank transfer" not in text


@pytest.mark.parametrize("hash_", ["#/home", "#/shop/orders", "#/competitions/music", "#/programmes/recreational"])
def test_phone_layout(phone, hash_):
    phone.go(hash_, demo=True)
    # No sideways scrolling, bottom menu visible, buttons big enough to tap
    assert phone.p.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")
    assert phone.p.locator(".side").bounding_box()["y"] > 600
    small = phone.p.evaluate("[...document.querySelectorAll('#page .btn:not(.sm)')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 44).length")
    assert small == 0
