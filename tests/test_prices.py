"""NGL's price list (prices.json) and the order check the card-payments script runs before charging (server/validate-order.js).
Sample data only (?demo): nothing is written to the database and nothing is charged.
The orders checked here are made by the app's own buttons (Shop basket, Skills Book, licences, packs, Graduation medals),
with api.placeOrder swapped for a recorder that keeps the exact document the app would save (data.js orderDoc).
"""
import json, os
import pytest
from conftest import ROOT, Page

PRICES = json.load(open(os.path.join(ROOT, "prices.json"), encoding="utf-8"))
VALIDATOR = open(os.path.join(ROOT, "server", "validate-order.js"), encoding="utf-8").read()


# ---------- today's prices (these must not change without Dave agreeing) ----------
def test_price_list_holds_todays_prices():
    P = PRICES
    assert P["vatRate"] == 0.2
    assert [b["price"] for b in P["licences"]["preschool"]["bands"]] == [150, 250, 400, 750]
    assert [b["price"] for b in P["licences"]["recreational"]["bands"]] == [200, 300, 500, 1000, 1250, 1500, 2000]
    assert [b["price"] for b in P["licences"]["schools"]["bands"]] == [150, 250, 400, 750, 1000, 1250, 1500]
    assert all(P["licences"][k]["vat"] for k in ("preschool", "recreational", "schools"))
    assert {k: v["price"] for k, v in P["packs"]["preschool"]["items"].items()} == {"pack1": 100, "pack2": 100, "pack3": 100, "pack4": 100, "seasonal": 50}
    assert P["packs"]["preschool"]["vat"] is True
    assert {p["k"]: p["price"] for p in P["products"]} == {"gbook": 3, "recbook": 4, "recmedal": 3, "schbook": 3, "schcert": 0.1, "pspass": 4, "psmedal": 2, "psposter": 15, "tshirt": 12}
    assert not any(p["vat"] for p in P["products"])
    assert not any(p.get("needs") for p in P["products"])                          # no licence fees: every club can order everything
    assert [(b["upTo"], b["price"]) for b in P["postage"]["bands"]] == [(20, 4), (100, 8), (None, 12)]
    assert P["graduation"]["graduate"]["price"] == 5 and P["graduation"]["spectator"]["price"] == 5 and P["graduation"]["vat"] is True
    assert P["included"]["poster"]["price"] == 0


@pytest.fixture(scope="module")
def lab(browser, base_url):
    """A sample-data tab with the order check loaded and api.placeOrder recording each order the app makes."""
    pg = Page(browser, base_url)
    pg.go("#/home", demo="books")
    pg.p.add_script_tag(content=VALIDATOR)
    pg.p.evaluate("""async () => {
      const d = await import('./js/data.js');
      window.PRICES = await (await fetch('prices.json', {cache: 'no-store'})).json();
      window.DEMO = d.demo; window.ORDERS = [];
      d.default.placeOrder = async (lines, delivery, extra) => {
        const doc = {clubId: 'demo', clubName: 'SAADI Gymnastics', ...d.orderDoc(lines, delivery, extra)};
        doc.id = 'ORD-T' + (100 + window.ORDERS.length); window.ORDERS.push(JSON.parse(JSON.stringify(doc))); return {id: doc.id, total: doc.total}; };
      d.default.payByCard = async () => {};
      window.LIVE_CLUB = () => ({licences: JSON.parse(JSON.stringify(d.demo.licences))});
    }""")
    yield pg
    pg.close()


def made(pg, n_before):
    pg.p.wait_for_function("n => window.ORDERS.length > n", arg=n_before, timeout=10000)
    return pg.p.evaluate("window.ORDERS[window.ORDERS.length - 1]")


def count(pg):
    return pg.p.evaluate("window.ORDERS.length")


def submit_modal(pg, fill=None):
    pg.p.wait_for_selector(".modal form")
    for sel, val in (fill or {}).items():
        pg.p.fill(".modal " + sel, val)
    if pg.p.locator(".modal input[type=checkbox]").count():
        pg.p.check(".modal input[type=checkbox]")
    pg.p.click(".modal form button.btn >> nth=0")


@pytest.fixture(scope="module")
def real_orders(lab):
    """Every kind of order the app makes today, made by its own buttons."""
    pg, out = lab, {}
    # Shop basket: one batch of books; every product; every product with three more batches of Skills Books (200 of them, so 5% off)
    for name, adds in [("shop: 50 books", ["gbook"]), ("shop: everything", [p["k"] for p in PRICES["products"]]),
                       ("shop: over 100 items", [p["k"] for p in PRICES["products"]] + ["gbook"] * 3)]:
        pg.route("#/shop")
        for k in adds:
            pg.p.click(f'[data-act=add][data-prod="{k}"]')
            pg.p.wait_for_timeout(150)
        n = count(pg)
        pg.p.click("[data-act=checkout]")
        submit_modal(pg, {"#addr": "SAADI Gymnastics, Redbourn, AL3 7PP"})
        out[name] = made(pg, n)
    # General Skills Book: each batch, and one in between
    for q in (50, 150, 200, 500, 1000):
        pg.route("#/home"); pg.route("#/programmes/general/awards")      # a fresh screen: after paying, the Buy button stays disabled
        pg.p.click('[data-act=gl-batch][data-q="50"]')
        if q == 150:
            pg.p.click('[data-act=gl-qty][data-d="1"]'); pg.p.click('[data-act=gl-qty][data-d="1"]')
        else:
            pg.p.click(f'[data-act=gl-batch][data-q="{q}"]')
        n = count(pg); pg.p.click("[data-act=gl-buy]")
        out[f"Skills Book × {q}"] = made(pg, n)
    # Pre-School packs (licence live in the sample data)
    for k in ("pack3", "pack4", "seasonal"):
        pg.route("#/programmes/preschool/licence")
        n = count(pg); pg.p.click(f'[data-act=ps-pack][data-pack="{k}"]')
        out[f"Pre-School {k}"] = made(pg, n)
    # Graduation medals, with and without extra spectators
    for g, s in ((64, 0), (20, 7), (2000, 10000)):
        pg.route("#/programmes/schools/compete")
        n = count(pg); pg.p.click('[data-act=sch-medals] >> nth=0')
        submit_modal(pg, {"#mq": str(g), "#ms": str(s)})
        out[f"Graduation {g} + {s}"] = made(pg, n)
    # Group buying pay orders, as NGL Admin makes them (sample round)
    for o in pg.p.evaluate("async () => JSON.parse(JSON.stringify((await import('./js/admin/groupbuy.js')).demoPayOrders()))"):
        out[f"group buying {o['id']}"] = o
    return out


def check(pg, order, club="live"):
    return pg.p.evaluate("([o, c]) => validateOrder_(o, PRICES, c === 'live' ? LIVE_CLUB() : c)", [order, club])


def test_every_real_order_validates(lab, real_orders):
    assert len(real_orders) >= 14
    kinds = {o.get("kind") for o in real_orders.values()}
    assert {None, "supplies", "pack", "graduation", "groupbuy"} <= kinds
    for name, o in real_orders.items():
        r = check(lab, o)
        assert r["ok"], f"{name}: {r['error']}\n{o}"
        assert round(r["expectedTotal"] * 100) == round(o["total"] * 100), name
        assert all(isinstance(l["qty"], int) and l.get("k") for l in o["lines"]), name


def test_real_orders_have_todays_totals(real_orders):
    t = {k: round(o["total"], 2) for k, o in real_orders.items()}
    assert t["shop: 50 books"] == 158                    # 50 × £3 + £8 postage
    assert t["shop: everything"] == 50 * (3 + 4 + 3 + 4) + 10 * (3 + 0.1 + 2 + 12) + 15 + 12      # 50 of each book, one £15 poster, ten of everything else
    assert t["shop: over 100 items"] == 200 * 2.85 + 50 * (4 + 3 + 4) + 10 * (3 + 0.1 + 2 + 12) + 15 + 12
    assert [t[f"Skills Book × {q}"] for q in (50, 150, 200, 500, 1000)] == [158, 462, 582, 1362, 2562]
    assert t["Pre-School seasonal"] == 60 and t["Pre-School pack3"] == 120
    assert t["Graduation 64 + 0"] == 384 and t["Graduation 20 + 7"] == 162


# ---------- books in batches: the same discounts for every pathway (Dave, 15 Dec 2026) ----------
def test_book_batches(lab):
    got = lab.p.evaluate("""async () => { const m = await import('./js/prices.js');
      return Object.fromEntries(['gbook', 'schbook', 'recbook', 'pspass'].map(k => [k, m.batches(k).map(b => [b.qty, b.unit])])); }""")
    three = [[50, 3], [200, 2.85], [500, 2.7], [1000, 2.55]]
    four = [[50, 4], [200, 3.8], [500, 3.6], [1000, 3.4]]
    assert got == {"gbook": three, "schbook": three, "recbook": four, "pspass": four}
    assert {p["k"] for p in PRICES["products"] if p.get("batch")} == set(got)
    # the app and the payment check agree for every book at every quantity either side of each band
    bad = lab.p.evaluate("""async () => { const m = await import('./js/prices.js'), out = [];
      for (const k of ['gbook', 'schbook', 'recbook', 'pspass']) for (const q of [50, 150, 200, 450, 500, 950, 1000, 5000]) {
        const lines = [{k, qty: q, unit: m.unitFor(k, q)}, {k: 'postage', qty: 1, unit: m.postageFor(q)}];
        const r = validateOrder_({kind: 'supplies', lines, total: Math.round(lines.reduce((a, l) => a + l.qty * l.unit, 0) * 100) / 100}, PRICES);
        if (!r.ok) out.push([k, q, r.error]); } return out; }""")
    assert bad == []


def test_payment_check_still_reads_the_old_price_list(lab):
    """The new check goes live before the new prices: with no bookBatches in the list, any quantity is full price."""
    r = lab.p.evaluate("""() => { const P = JSON.parse(JSON.stringify(PRICES)); delete P.bookBatches;
      return validateOrder_({kind: 'supplies', total: 34, lines: [{k: 'gbook', qty: 10, unit: 3}, {k: 'postage', qty: 1, unit: 4}]}, P); }""")
    assert r["ok"], r


# ---------- tampered orders are refused ----------
TAMPER = {
    "a unit price changed to 1p": ("shop: everything", "o.lines.find(l => l.k === 'tshirt').unit = 0.01; fix(o)"),
    "the Skills Book at 1p": ("Skills Book × 150", "o.lines[0].unit = 0.01; fix(o)"),
    "the VAT line removed": ("Pre-School pack3", "o.lines = o.lines.filter(l => l.k !== 'vat'); fix(o)"),
    "the VAT altered": ("Graduation 64 + 0", "o.lines.find(l => l.k === 'vat').unit = 1; fix(o)"),
    "the VAT a penny short": ("Graduation 20 + 7", "o.lines.find(l => l.k === 'vat').unit -= 0.01; fix(o)"),
    "fewer books than a batch": ("Skills Book × 50", "o.lines[0].qty = 25; fix(o)"),
    "a quantity between batches": ("Skills Book × 200", "o.lines[0].qty = 210; fix(o)"),
    "the 1,000 price on 50 books": ("Skills Book × 50", "o.lines[0].unit = 2.55; fix(o)"),
    "the 200 price kept after dropping to 150": ("Skills Book × 200", "o.lines[0].qty = 150; fix(o)"),
    "postage removed": ("shop: over 100 items", "o.lines = o.lines.filter(l => l.k !== 'postage'); fix(o)"),
    "postage from a smaller band": ("shop: over 100 items", "o.lines.find(l => l.k === 'postage').unit = 4; fix(o)"),
    "a made-up item key": ("shop: 50 books", "o.lines[0].k = 'goldbar'; fix(o)"),
    "an extra made-up line": ("shop: 50 books", "o.lines.push({k: 'freebie', n: 'Free', qty: 1, unit: 0}); fix(o)"),
    "a negative quantity": ("shop: everything", "o.lines[0].qty = -10; fix(o)"),
    "a huge quantity": ("Skills Book × 50", "o.lines[0].qty = 1000000; fix(o)"),
    "a part quantity": ("Skills Book × 50", "o.lines[0].qty = 2.5; fix(o)"),
    "a total that doesn't match its lines": ("shop: 50 books", "o.total = 0.5"),
    "a pack at 1p": ("Pre-School pack4", "o.lines[0].unit = 0.01; o.lines[1].unit = 0; fix(o)"),
    "a pack that doesn't exist": ("Pre-School pack4", "o.pack = 'pack9'"),
    "Graduation medals at 1p": ("Graduation 64 + 0", "o.lines[0].unit = 0.01; o.lines[1].unit = 0; fix(o)"),
    "an unknown order type": ("shop: 50 books", "o.kind = 'gift'"),
    "a licence line on a shop order": ("shop: 50 books", "o.lines.unshift({k: 'licence', n: 'x', qty: 1, unit: 1}); fix(o)"),
    "no lines at all": ("shop: 50 books", "o.lines = []; o.total = 0"),
    "group buying made by a club": ("group buying", "delete o.createdBy"),
    "group buying without an ORD-GB reference": ("group buying", "o.id = 'ORD-ABCDE'"),
    "group buying with another invoice's reference": ("group buying", "o.invoiceNo = 'GB209911-99'"),
    "group buying not adding up": ("group buying", "o.total = Math.round((o.total - 10) * 100) / 100"),
    "group buying with a made-up line": ("group buying", "o.lines.push({k: 'gift', n: 'x', qty: 1, unit: 5}); fix(o)"),
    "an ORD-GB reference on a club order": ("shop: 50 books", "o.id = 'ORD-GB202611-01'"),
}


@pytest.mark.parametrize("what", list(TAMPER))
def test_tampered_order_is_refused(lab, real_orders, what):
    base, js = TAMPER[what]
    o = next(v for k, v in real_orders.items() if k.startswith(base))
    r = lab.p.evaluate("""([o, js]) => { const fix = x => { x.total = Math.round(x.lines.reduce((a, l) => a + l.qty * l.unit, 0) * 100) / 100; };
      o = JSON.parse(JSON.stringify(o)); eval(js); return validateOrder_(o, PRICES, LIVE_CLUB()); }""", [o, js])
    assert not r["ok"] and r["error"], f"{what} was allowed"


def test_no_licence_needed(lab, real_orders):
    """No licence fees (11 Dec 2026): a club with no licence at all can buy every product and every pack."""
    none = {"licences": {}}
    assert check(lab, real_orders["shop: everything"], none)["ok"]
    assert check(lab, real_orders["Pre-School pack3"], none)["ok"]


def test_no_price_list_no_payment(lab, real_orders):
    r = lab.p.evaluate("o => validateOrder_(o, null)", real_orders["shop: 50 books"])
    assert not r["ok"]


# ---------- one source of truth ----------
def test_app_copy_matches_prices_json(lab):
    app = lab.p.evaluate("async () => (await import('./js/prices.js')).default")
    assert app == PRICES, "js/prices.js no longer matches prices.json: paste prices.json into js/prices.js"


def test_prices_on_screen_come_from_the_price_list(lab):
    pg = lab
    pg.route("#/shop")
    shop = pg.p.inner_text("#page")
    for p in PRICES["products"]:
        assert p["n"] in shop
    assert "£3 each" in shop and "£0.10 each" in shop and "£12 each" in shop
    pg.route("#/programmes/preschool/licence")
    t = pg.p.inner_text("#page")
    assert "£100" in t and "£50" in t                                               # the packs
    pg.route("#/programmes/general/awards")
    t = pg.p.inner_text("#page")
    assert "£3 per book for 50" in t and "£2.55 each" in t and "Put our club logo on the front cover" in t      # the club-logo option
    for path, want in (("preschool", ["Buy books, unlock the tools", "£4 each", "£2 each"]), ("recreational", ["Buy books, unlock the tools", "£4 each", "£3 each"]), ("schools", ["Buy books, unlock the tools", "£3 each", "£0.10 each"])):
        pg.route(f"#/programmes/{path}/licence")
        t = pg.p.inner_text("#page")
        for w in want:
            assert w.lower() in t.lower(), f"{path}: {w} not shown"
    pg.route("#/programmes/schools/compete")
    assert "£5 + VAT" in pg.p.inner_text("#page")
