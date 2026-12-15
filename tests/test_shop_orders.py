"""Shop by pathway, cancelling an unpaid order, and deleting test orders in NGL Admin (Dave, 15 Dec 2026)."""


def test_shop_is_grouped_by_pathway_with_the_book_first(page):
    page.go("#/shop", demo=True)
    heads = [h.upper() for h in page.p.locator("#page .shopsec > h2").all_inner_texts()]
    assert heads == ["PRE-SCHOOL", "SCHOOLS", "RECREATIONAL", "GENERAL LEAGUE", "STAFF KIT"]
    for k, book in {"preschool": "pspass", "schools": "schbook", "recreational": "recbook", "general": "gbook"}.items():
        assert page.p.locator(f"#shop-{k} [data-act=add]").first.get_attribute("data-prod") == book
        assert "Unlocks the" in page.p.inner_text(f"#shop-{k}")
    assert page.p.locator("#shop-preschool [data-act=ps-pack]").count() == 5
    page.p.click("[data-prod=psposter]")                     # one £15 poster, not ten
    page.p.wait_for_selector(".basket .qty")
    assert page.p.inner_text(".basket .qty b") == "1"


def test_shop_fits_a_phone(phone):
    phone.go("#/shop", demo=True)
    assert phone.p.evaluate("document.documentElement.scrollWidth <= window.innerWidth")


def test_cancel_only_on_the_clubs_own_unpaid_orders(page):
    page.go("#/shop/orders", demo=True)
    assert page.p.locator("[data-act=cancel-order][data-order=ORD-R2M6F]").count() == 1
    assert page.p.locator("[data-act=cancel-order][data-order=ORD-K3M7Q]").count() == 0      # paid
    assert page.p.locator("tr", has_text="ORD-GB").locator("[data-act=cancel-order]").count() == 0   # NGL's group-buying invoice
    page.p.click("[data-act=cancel-order][data-order=ORD-R2M6F]")
    page.p.click("#yes")
    page.p.wait_for_function("!document.querySelector('#page').innerText.includes('ORD-R2M6F')", timeout=10000)


def test_admin_deletes_unpaid_but_not_real_paid_orders(page):
    page.go("#/admin/orders/all", demo=True)
    page.p.wait_for_selector("[data-act=adm-test]")
    assert page.p.locator("[data-act=adm-order-delete][data-orders=ORD-R2M6F]").count() == 1
    assert page.p.locator("[data-act=adm-order-delete][data-orders=ORD-R7Y3J]").count() == 0
    page.p.click("[data-act=adm-order-delete][data-orders=ORD-R2M6F]")
    assert "can’t be undone" in page.p.wait_for_selector("#odYes >> xpath=ancestor::div[2]").inner_text()


RULE = """(async () => { const m = await import('./js/firebase.js'); const {fs, A, D} = await m.fb(), me = A.currentUser.uid;
  const ref = fs.doc(D, 'orders', 'ORD-T' + Math.random().toString(36).slice(2, 7).toUpperCase());
  await fs.setDoc(ref, {clubId: me, status: 'awaiting-payment', total: 1, lines: []});
  const go = async c => { try { await fs.updateDoc(ref, c); return 'ALLOWED'; } catch (e) { return e.code; } };
  const out = [await go({status: 'cancelled', cancelledAt: fs.serverTimestamp(), total: 0}), await go({status: 'paid'}),
    await go({status: 'cancelled', cancelledAt: fs.serverTimestamp()}), await go({status: 'awaiting-payment'})];
  try { await fs.deleteDoc(ref); out.push('ALLOWED'); } catch (e) { out.push(e.code); } return out; })()"""


def test_rules_club_can_cancel_unpaid_and_nothing_more(account):
    """Needs the 15 Dec 2026 firestore.rules on the TEST database."""
    d = "permission-denied"
    assert account["page"].p.evaluate(RULE) == [d, d, "ALLOWED", d, d]
