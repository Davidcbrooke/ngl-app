"""A new club's journey on the STAGING database: reserve, change, calendar, cancel,
shop, order (straight to Stripe's secure checkout), log out and back in. Runs in order, sharing one test club."""


def test_new_club_lands_on_home(account):
    pg = account["page"]
    pg.route("#/home")
    pg.p.wait_for_function("document.querySelector('#page h1') && document.querySelector('#page h1').innerText.toUpperCase().includes('AUTOTEST')", timeout=15000)
    assert "AUTOTEST GYMNASTICS CLUB" in pg.p.inner_text("#page h1").upper()
    assert "Reserve places for 2027" in pg.p.inner_text("#page")


def test_reserve_change_and_calendar(account):
    pg = account["page"]
    pg.route("#/competitions")
    pg.p.click("[data-act=reserve] >> nth=0")
    pg.p.fill("#n", "8")
    pg.p.click(".modal form .btn")
    assert "Your reference is NGL-" in pg.toast()
    pg.route("#/competitions/places")
    assert "8" in pg.p.inner_text("#page table")
    pg.p.click("[data-act=change-res] >> nth=0")
    pg.p.fill("#n", "12")
    pg.p.click(".modal form .btn")
    pg.p.wait_for_timeout(2500)
    assert "12" in pg.p.inner_text("#page table")
    with pg.p.expect_download() as d:
        pg.p.click("[data-act=ics][data-comp=all]")
    ics = open(d.value.path(), encoding="utf-8").read()
    assert ics.startswith("BEGIN:VCALENDAR") and "12 places reserved" in ics


def test_cancel_reservation(account):
    pg = account["page"]
    pg.route("#/competitions/places")
    pg.p.click("[data-act=change-res] >> nth=0")
    pg.p.click("[data-cancel]")
    pg.p.click("[data-cancel]")
    pg.p.wait_for_selector("text=No places reserved yet", timeout=15000)


def test_basket_order_goes_straight_to_payment(account):
    pg = account["page"]
    pg.route("#/shop")
    pg.p.click("[data-act=add][data-prod=gbook]")
    pg.p.wait_for_selector(".basket >> text=£158")         # 50 × £3 + £8 postage
    pg.p.click("[data-act=checkout]")
    pg.p.fill("#addr", "AUTOTEST club, 1 Test Road, AB1 2CD")
    pg.p.click(".modal form .btn")
    pg.p.wait_for_url("**checkout.stripe.com**", timeout=45000)   # Stripe sandbox; nothing is paid
    pg.p.go_back()
    pg.p.wait_for_selector("#page h1", timeout=20000)
    pg.route("#/shop/orders")
    pg.p.wait_for_selector("#page >> text=Finish payment", timeout=20000)
    page_text = pg.p.inner_text("#page")
    assert "Not paid" in page_text and "Finish payment" in page_text and "£158" in page_text


def test_club_adds_other_email_addresses(account):
    """My club > Club details: other addresses for NGL emails are checked, tidied and saved on the club record."""
    pg = account["page"]
    pg.route("#/club")
    assert "Emails from NGL" in pg.p.inner_text("#page") and "only" in pg.p.inner_text("#page")
    pg.p.click("#page [data-act=edit-club] >> nth=0")
    pg.p.fill("#extra", "not-an-email")
    pg.p.click(".modal form .btn")
    assert "doesn’t look like an email address" in pg.p.inner_text(".modal #err")
    # mixed case, a repeat and the login email itself: two addresses are kept
    pg.p.fill("#extra", f"Coach@Example.com, coach@example.com\n{account['email']}\nsecretary@example.com")
    pg.p.click(".modal form .btn")
    pg.p.wait_for_selector("#page >> text=coach@example.com, secretary@example.com", timeout=20000)
    saved = pg.p.evaluate("""(async () => { const api = (await import('./js/data.js')).default; return (await api.club()).extraEmails; })()""")
    assert saved == ["coach@example.com", "secretary@example.com"]
    # and taken off again
    pg.p.click("#page [data-act=edit-club] >> nth=0")
    pg.p.fill("#extra", "")
    pg.p.click(".modal form .btn")
    pg.p.wait_for_selector("#page >> text=Add an email", timeout=20000)


def test_log_out_and_back_in(account):
    pg = account["page"]
    pg.route("#/club")
    pg.p.click("#page [data-act=signout]")
    pg.p.wait_for_selector("#authRoot h1", timeout=15000)
    pg.p.fill("#email", account["email"])
    pg.p.fill("#pw", account["pw"])
    pg.p.click("#f button")
    pg.p.wait_for_selector("#page h1", timeout=20000)
    pg.route("#/home")     # back in as the same club
    pg.p.wait_for_function("document.querySelector('#page h1') && document.querySelector('#page h1').innerText.toUpperCase().includes('AUTOTEST')", timeout=15000)
    pg.route("#/shop/orders")
    pg.p.wait_for_selector("#page >> text=Orders & receipts", timeout=20000)
    # The club's orders load. There's an order row only if the card-checkout test ran;
    # it's skipped while the card script reads the live database, so "No orders yet" is fine too.
    loaded = pg.p.locator("#page table >> text=ORD-").or_(pg.p.locator("#page .empty >> text=No orders yet"))
    loaded.first.wait_for(timeout=20000)


def test_graduation_shows_for_families(account):
    """A club publishes a Graduation: parents (not signed in) can read it in familyEvents; deleting it removes it."""
    pg = account["page"]
    r = pg.p.evaluate("""(async () => { const api = (await import('./js/data.js')).default, m = await import('./js/firebase.js'), {fs, A, D} = await m.fb();
      await api.syncFamilyEvents([{id: 't1', title: 'AUTOTEST Graduation', date: '2099-07-01', time: '10:00', venue: 'Test hall', schoolName: '', medals: 4}]);
      const q = await fs.getDocs(fs.query(fs.collection(D, 'familyEvents'), fs.where('clubId', '==', A.currentUser.uid)));
      const d = q.docs.map(x => x.data()); await api.syncFamilyEvents([]);
      const q2 = await fs.getDocs(fs.query(fs.collection(D, 'familyEvents'), fs.where('clubId', '==', A.currentUser.uid)));
      return [d.length, d[0] && d[0].title, d[0] && ('medals' in d[0]), q2.size]; })()""")
    assert r == [1, "AUTOTEST Graduation", False, 0]
