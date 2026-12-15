"""Accessibility (DESIGN.md section 10): axe-core finds no serious or critical problems on the main screens."""
import pytest

AXE = "https://cdnjs.cloudflare.com/ajax/libs/axe-core/4.10.2/axe.min.js"
SCREENS = ["#/better", "#/groupbuy", "#/admin/sales", "#/programmes/general/awards", "#/programmes/general/compete", "#/programmes/general/families", "#/programmes/schools", "#/programmes/schools/teach", "#/programmes/schools/teach/profit", "#/programmes/schools/teach/secondary", "#/programmes/schools/compete", "#/programmes/recreational/teach", "#/programmes/recreational/teach/plan", "#/programmes/recreational/awards", "#/programmes/recreational/compete", "#/programmes/performance", "#/programmes/university", "#/programmes/masters", "#/programmes/general", "#/programmes/schools", "#/home", "#/competitions", "#/rules", "#/programmes/recreational", "#/programmes/preschool", "#/programmes/preschool/teach", "#/programmes/preschool/teach/plans", "#/programmes/preschool/licence", "#/admin", "#/shop", "#/shop/orders", "#/club", "#/help"]


GATED = ["#/club", "#/programmes/preschool/teach", "#/programmes/schools/teach/secondary", "#/programmes/schools/compete", "#/programmes/general/families", "#/programmes/recreational/teach/plan"]


# Every screen as a club without books sees it (locks showing), and the gated tools again once unlocked
@pytest.mark.parametrize("hash_,demo", [(h, True) for h in SCREENS] + [(h, "books") for h in GATED])
def test_no_serious_accessibility_problems(page, hash_, demo):
    page.go(hash_, demo=demo)
    page.p.add_script_tag(url=AXE)
    res = page.p.evaluate("""async () => { const r = await axe.run(document, {resultTypes: ['violations']});
        return r.violations.filter(v => ['serious', 'critical'].includes(v.impact))
          .map(v => v.id + ': ' + v.help + ' (' + v.nodes.length + ') e.g. ' + v.nodes[0].target.join(' ')); }""")
    assert not res, "\n".join(res)


def test_login_screen_accessible(page):
    page.go()
    page.p.add_script_tag(url=AXE)
    res = page.p.evaluate("""async () => (await axe.run(document)).violations.filter(v => ['serious', 'critical'].includes(v.impact)).map(v => v.id + ': ' + v.help)""")
    assert not res, "\n".join(res)
