"""NGL Admin · Mail-outs (sample data): the calendar of Brevo emails. Read only: it never talks to Brevo."""


def open_mailouts(page, month=""):
    page.go("#/admin/mailouts" + ("/" + month if month else ""), demo=True)
    page.p.wait_for_selector(".mo-root .mo-cal", timeout=20000)


def test_tile_and_calendar(page):
    page.go("#/admin", demo=True)
    page.p.wait_for_selector("a[href='#/admin/mailouts']", timeout=20000)
    open_mailouts(page)
    assert "MAIL-OUTS" in page.p.inner_text("#page h1").upper()
    root = page.p.inner_text(".mo-root")
    for s in ("Sent", "Scheduled in Brevo", "Booking Rhythm will send", "Draft (not sent)", "Never send", "Next 14 days", "Always on", "Welcome to the NGL Club Hub"):
        assert s.upper() in root.upper(), s
    assert page.p.locator(".mo-day.today").count() == 1
    assert page.p.locator(".mo-day.today .mo-chip").count() >= 1      # today's planned club email
    assert page.p.locator(".mo-chip.never").count() <= 1


def test_details_and_months(page):
    open_mailouts(page)
    page.p.locator(".mo-list .mo-row", has_text="Unbooked reserved places").first.click()
    t = page.p.inner_text(".modal, dialog, [role=dialog]")
    assert "Club Hub clubs (minus clubs already booked)" in t and "admin@nationalgymnasticsleague.co.uk" in t and "34" in t
    page.p.keyboard.press("Escape")
    open_mailouts(page, "2030-01")
    assert "JANUARY 2030" in page.p.inner_text(".mo-head h2").upper()
    assert "No emails this month." in page.p.inner_text(".mo-root")
