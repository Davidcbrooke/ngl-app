"""Recreational set-up guide (js/pathways/rec-setup.js), the rotation rules behind it (rec-rotation.js), Class rotations and
the coach link (js/views/coach.js). Sample data only. `own()` gives the sample club its own saved set-up, kept in the browser
like a real club's record, so closing the page and coming back can be tested."""
import json
import pytest
from conftest import ROOT, Page

AXE = "https://cdnjs.cloudflare.com/ajax/libs/axe-core/4.10.2/axe.min.js"
NEW = {"name": "New Club", "recTerm": {}, "rotaJson": json.dumps({"groups": [], "locations": [], "sessions": {}})}
SESSIONS = """async () => { const D = (await import('./js/tools/rotation.js'))._rp.data(), o = [];
  for (const [d, v] of Object.entries(D.sessions)) for (const [g, l] of Object.entries(v)) for (const s of l) o.push([d, g, s.start_min, s.duration, s.location, s.locationB || '', s.title || ''].join('|')); return o.sort(); }"""


def own(pg, club):
    """Serve js/data.js with the sample club replaced by `club`; what the app saves on it survives a reload."""
    extra = """
if (MODE === 'demo') { const K = 'test.club', keep = ['recTerm', 'rotaJson', 'recSetup', 'recCoach']; let was = {}; try { was = JSON.parse(localStorage.getItem(K) || '{}'); } catch (_) {}
  demo.club = new Proxy(Object.assign({}, demo.club, %s, was), {set(t, k, v){ t[k] = v; localStorage.setItem(K, JSON.stringify(Object.fromEntries(keep.filter(x => t[x] !== undefined).map(x => [x, t[x]])))); return true; }}); }
""" % json.dumps(club)
    body = open(f"{ROOT}/js/data.js", encoding="utf-8").read() + extra
    pg.ctx.route("**/js/data.js*", lambda r: r.fulfill(body=body, content_type="text/javascript"))


def rs(name, **data):
    return f"[data-rs={name}]" + "".join(f"[data-{k}='{v}']" for k, v in data.items())


def on(pg):
    return pg.p.inner_text(".rs-steps .on").split("\n")[0]


def open_setup(pg, step=None):
    pg.go("#/programmes/recreational/teach/setup", demo="books")
    pg.p.wait_for_selector("#rsRoot .rs-steps", timeout=20000)
    if step:
        pg.p.click(f".rs-steps button >> nth={step - 1}")


def to_classes(pg):
    """A brand-new club, from step 1 to step 3."""
    pg.p.click(rs("next"))
    pg.p.fill("#rsStart", "2027-01-09")
    pg.p.click(rs("next"))
    assert on(pg) == "3. Your classes"


def fits(pg):
    return pg.p.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")


def saved(pg):
    return json.loads(pg.p.evaluate("localStorage.getItem('test.club') || '{}'"))


# ---------- the rules ----------
def test_rules_sets_and_classes_round_trip(page):
    """Classes shown in sets come back as the same classes, with their ids and anything else saved on them."""
    page.go("#/home", demo=True)
    r = page.p.evaluate("""async () => { const R = await import('./js/pathways/rec-rotation.js'), wk = ['Monday', 'Tuesday', 'Wednesday'];
      const old = [{id: 'a', days: wk, start: 960, groups: 6, names: [null, 'Stars', null, null, null, 'Purple']}, {id: 'b', days: wk, start: 1020, groups: 6}, {id: 'c', days: wk, start: 1080, groups: 6},
        {id: 'd', day: 'Saturday', start: 540, groups: 4, len: 45, warm: 10, cool: 5, pre: true}], t = {classLen: 60}, sets = R.setsFrom(old, t), shown = sets.map(s => [s.days.length, [...s.times], s.len, s.groups]);
      let n = 0; const back = R.classesFrom(sets, old, R.usualLen(sets), () => 'new' + ++n), by = id => back.find(c => c.id === id);
      sets.find(s => s.times.length === 2).times.push(1140); const more = R.classesFrom(sets, old, 60, () => 'new' + ++n);
      return {sets: shown, ids: back.map(c => c.id).sort(), d: by('d'), a: by('a').names, b: 'names' in by('b'), n: more.filter(c => c.id.startsWith('new')).length, kept: more.length}; }""")
    assert sorted(r["sets"]) == sorted([[3, [960], 60, 6], [3, [1020, 1080], 60, 6], [1, [540], 45, 4]])
    assert r["ids"] == ["a", "b", "c", "d"]
    assert r["d"] == {"id": "d", "days": ["Saturday"], "start": 540, "groups": 4, "len": 45, "warm": 10, "cool": 5, "pre": True}
    assert r["a"] == ["", "Stars", "", "", "", ""] and not r["b"]          # "Purple" is just the purple group
    assert (r["n"], r["kept"]) == (1, 5)


def test_rules_every_group_every_piece_no_clash(page):
    """Any length, up to six groups: each fortnight every group does all six pieces, no two share one, and the times add up."""
    page.go("#/home", demo=True)
    bad = page.p.evaluate("""async () => { const R = await import('./js/pathways/rec-rotation.js'), bad = [];
      for (const len of [45, 60, 75, 90]) for (const wk of ['A', 'B']) { const all = [0, 1, 2, 3, 4, 5].map(gi => R.sessionsFor({start: 540, groups: 6, len}, gi, {map: {}}, {}));
        all.forEach((l, gi) => { let at = 540; l.forEach(s => { if (s.start !== at) bad.push(['gap', len, gi]); at += s.d; }); if (at !== 540 + len) bad.push(['length', len, gi, at]);
          if (new Set(l.filter(s => s.codeB).flatMap(s => [s.code, s.codeB])).size !== 6) bad.push(['pieces', len, gi]); });
        for (let r = 1; r < 4; r++) if (new Set(all.map(l => wk === 'A' ? l[r].code : l[r].codeB)).size !== 6) bad.push(['clash', len, wk, r]); }
      const none = {pieces: {BA: 'none'}}; for (let gi = 0; gi < 6; gi++) { const l = R.sessionsFor({start: 540, groups: 6}, gi, {map: {}}, none); if (l.length !== 5 || l.some(s => s.code === 'BA' || s.codeB === 'BA')) bad.push(['no bars', gi]); }
      return bad; }""")
    assert bad == []


# ---------- a brand-new club ----------
def test_new_club_sets_up_in_four_steps(page):
    own(page, NEW)
    page.go("#/home", demo="books")
    page.p.click(".attn a:has-text('Start')")
    page.p.wait_for_selector(".rs-steps")
    page.p.fill("[data-rk=area][data-c=VT]", "Vault run")
    page.p.click(rs("next"))                                    # one tap, straight from the box
    assert on(page) == "2. Your term"
    page.p.click(rs("next"))
    assert "Add the first day of term" in page.p.inner_text("#rsErr")
    page.p.fill("#rsStart", "2027-01-09")
    page.p.click(rs("next"))
    page.p.click(rs("next"))
    assert "Pick at least one day" in page.p.inner_text("#rsErr")
    for i in range(3):
        page.p.click(f"[data-rs=day] >> nth={i}")
    page.p.click(rs("addtime")); page.p.click(rs("addtime")); page.p.click(rs("groups", v=6))
    page.p.click(rs("addset")); page.p.click(rs("day", i=1, v="Saturday")); page.p.click(rs("len", i=1, v=45))
    page.p.fill("#rsT1", "09:00"); page.p.press("#rsT1", "Enter")
    page.p.click(rs("next"))
    t = page.p.inner_text("#rsRoot")
    assert "Every group goes on every piece" in t and "None of your classes clash" in t and "7 classes a week" in t
    page.p.click(rs("save"))
    page.p.wait_for_selector(".rs-big", timeout=15000)
    assert page.p.evaluate("location.hash") == "#/programmes/recreational"
    c = saved(page); rota = json.loads(c["rotaJson"])
    assert c["recTerm"]["start"] == "2027-01-09" and not c.get("recSetup")
    assert [(len(x["days"]), x["start"], x.get("len")) for x in rota["rec"]["classes"]] == [(3, 960, None), (3, 1020, None), (1, 540, 45)]
    assert len(rota["sessions"]["Monday"]) == 6 and rota["sessions"]["Saturday"]["rec_0"][-1]["start_min"] == 540 + 45 - 4       # a 45-minute class has a 4-minute cool-down
    assert "Vault run" in [l["name"] for l in rota["locations"]]
    page.p.reload()                                             # and it's still there next time, with nothing left to do on Home
    page.p.wait_for_selector(".rs-big", timeout=20000)
    page.route("#/home")
    assert "Set up Recreational" not in page.p.inner_text("#page")


def test_stop_and_carry_on(page):
    own(page, NEW)
    open_setup(page); to_classes(page)
    page.p.click("[data-rs=day] >> nth=1")
    page.p.wait_for_function("/^Saved/.test(document.getElementById('rsStatus').textContent)", timeout=5000)
    page.go("#/home", demo="books"); page.p.reload(); page.p.wait_for_selector(".attn")
    assert "step 3 of 4" in page.p.inner_text(".attn")
    page.p.click(".attn a:has-text('Carry on')")
    page.p.wait_for_selector(".rs-steps")
    assert on(page) == "3. Your classes"
    assert "on" in page.p.locator("[data-rs=day]").nth(1).get_attribute("class")
    page.p.click(".rs-steps button >> nth=1")
    assert page.p.input_value("#rsStart") == "2027-01-09"


# ---------- a club that's already set up ----------
def test_changes_wait_until_saved_and_undo(page):
    own(page, {})
    open_setup(page)
    assert page.p.locator(rs("save")).is_hidden()
    before = page.p.evaluate(SESSIONS)
    page.p.locator("[data-rk=area][data-c=BM]").press_sequentially("x")       # typing: Save shows without leaving the box
    assert page.p.locator(rs("save")).is_visible()
    page.p.fill("[data-rk=area][data-c=BM]", "Beam by the window"); page.p.locator("#page h1").click()
    page.p.wait_for_timeout(1500)
    assert page.p.evaluate(SESSIONS) == before and saved(page)["recSetup"]["draft"]
    page.route("#/home")
    assert "changes not saved yet" in page.p.inner_text(".attn")
    page.p.click(".attn a:has-text('Carry on')"); page.p.wait_for_selector(".rs-steps")
    page.p.click(rs("undo")); page.p.wait_for_timeout(400)
    assert page.p.locator(rs("save")).is_hidden() and not saved(page).get("recSetup")


def test_save_changes_only_what_was_changed(page):
    own(page, {})
    open_setup(page)
    before = page.p.evaluate(SESSIONS); old = page.p.input_value("[data-rk=area][data-c=BM]")
    page.p.fill("[data-rk=area][data-c=BM]", "Beam by the window"); page.p.click(rs("save"))       # one tap, straight from the box
    assert "Saved" in page.toast()
    now = page.p.evaluate(SESSIONS)
    assert now != before and sorted(s.replace("Beam by the window", old) for s in now) == before
    assert sorted(c["id"] for c in json.loads(saved(page)["rotaJson"])["rec"]["classes"]) == ["rc1", "rc2", "rc3"]


def test_overview_buttons(page):
    own(page, {})
    page.go("#/programmes/recreational", demo="books")
    page.p.wait_for_selector(".rs-big", timeout=20000)
    t = page.p.inner_text(".rs-big").lower()
    assert all(x.lower() in t for x in ["Go Live", "Run your class", "Start a new term", "Change my classes", "Change my gym", "Print"])
    page.p.click("[data-act=rec-golive]")
    page.p.wait_for_selector("#liveView", timeout=15000)
    page.p.click("[data-act=rp-exit]")
    page.p.wait_for_selector(".rs-big", timeout=15000)                     # Exit Live comes back to where you pressed it
    assert page.p.evaluate("location.hash") == "#/programmes/recreational"
    page.p.click("[data-act=rec-setup][data-step='1']"); page.p.wait_for_selector(".rs-steps")
    assert on(page) == "1. Your gym"


def test_same_guide_in_the_planner(page):
    own(page, {})
    page.go("#/tools/rotation/recreational", demo="books")
    page.p.wait_for_selector("#recView .rs-steps", timeout=20000)
    page.go("#/programmes/recreational/teach/club", demo="books")          # the old Club plan address still works
    page.p.wait_for_selector("#rsRoot .rs-steps", timeout=20000)


def test_class_rotations_follow_the_planner(page):
    own(page, {})
    page.go("#/programmes/recreational/teach/rotations", demo="books")
    page.p.wait_for_selector("#rsRota .rs-rot", timeout=20000)
    rota = page.p.locator("#rsRota .rs-rot")
    page.p.select_option("#rsRota select", "Saturday600"); page.p.wait_for_selector("#rsRota .rs-rot :text('10:00am') >> nth=0")
    page.p.click(rs("wk", v="A")); page.p.wait_for_selector("#rsRota .rs-rot tr >> nth=0 >> text=Forward floor")
    assert rota.locator("tr").count() == 6 and "Ruby" in rota.inner_text()
    page.p.click(rs("wk", v="B")); page.p.wait_for_selector("#rsRota .rs-rot tr >> nth=0 >> text=Backward floor")
    assert "Ruby" in rota.inner_text()


def test_full_hall_clash_is_shown(page):
    """A squad booked on FULL HALL during a Recreational class: the check step says so."""
    own(page, {})
    page.go("#/programmes/recreational/teach/setup", demo="books"); page.p.wait_for_selector("#rsRoot .rs-steps")
    d = page.p.evaluate("async () => JSON.parse(JSON.stringify((await import('./js/tools/rotation.js'))._rp.data()))")
    d["locations"].append({"id": "fh", "name": "FULL HALL", "category": "Other", "colour": "#333"})
    d["groups"].append({"id": "g_y", "name": "Youth Gym", "section": "squad", "colour": "#333", "days": ["Monday"]})
    d["sessions"]["Monday"]["g_y"] = [{"location": "FULL HALL", "start_min": 16 * 60, "duration": 60, "title": ""}]
    page.p.evaluate("d => { const c = JSON.parse(localStorage.getItem('test.club') || '{}'); c.rotaJson = JSON.stringify(d); localStorage.setItem('test.club', JSON.stringify(c)); }", d)
    page.p.reload(); page.p.wait_for_selector("#rsRoot .rs-steps", timeout=20000)
    page.p.click(".rs-steps button >> nth=3")
    assert "Youth Gym" in page.p.inner_text("#rsRoot")


def test_without_books_the_guide_explains(page):
    own(page, NEW)
    page.go("#/programmes/recreational/teach/setup", demo=True)
    page.p.wait_for_timeout(1200)
    t = page.p.inner_text("#page")
    assert "Buy books to unlock" in t and "Four short steps" in t and page.p.locator(".rs-steps").count() == 0
    page.route("#/home")
    assert "Set up Recreational" not in page.p.inner_text("#page")


# ---------- coaches ----------
def coach(pg, code="sample", hash_=""):
    pg.p.goto(f"{pg.base}?demo&books&coach=demo.{code}{hash_}")
    pg.p.wait_for_selector("#page h1", timeout=20000)


def test_share_with_coaches(page):
    own(page, {})
    page.go("#/programmes/recreational", demo="books")
    page.p.click("[data-act=rec-share]", timeout=20000)
    page.p.wait_for_selector("#coachQR svg", timeout=15000)
    assert "coach=demo.sample" in page.p.input_value("#coachLink")


def test_coach_link_on_a_phone(phone):
    """No login, no club menu, only the four teaching screens; the class's own times."""
    coach(phone)
    phone.p.wait_for_selector("[data-act=rec-run-set][data-k=cls]", timeout=15000)
    assert phone.p.locator(".paths a").all_inner_texts() == ["Run your class", "Lesson plan", "Warm-ups", "Class rotations"]
    assert phone.p.locator(".side").is_hidden() and fits(phone)
    phone.p.click("[data-act=rec-run-set][data-k=cls] >> nth=0"); phone.p.click("[data-act=rec-run-set][data-k=gi] >> nth=1")
    phone.p.click("[data-act=rec-run-start]"); phone.p.wait_for_selector(".stephead")
    for h in ("plan", "warmups", "rotations"):
        phone.p.click(f".paths a[href='#/coach/{h}']"); phone.p.wait_for_timeout(700)
        assert fits(phone), h
    assert phone.p.locator("[data-act=rec-setup]").count() == 0             # nothing here changes the club's set-up


def test_replaced_coach_link(phone):
    coach(phone, "old")
    assert "replaced" in phone.p.inner_text("#page h1").lower() and phone.p.locator(".paths").count() == 0


# ---------- phone and accessibility ----------
def test_guide_fits_a_phone(phone):
    own(phone, NEW)
    open_setup(phone); assert fits(phone)
    phone.p.click(rs("next")); assert fits(phone)
    phone.p.fill("#rsStart", "2027-01-09"); phone.p.click(rs("next")); assert fits(phone)
    phone.p.click("[data-rs=day] >> nth=0"); phone.p.click(rs("addtime")); phone.p.click(rs("next"))
    assert on(phone) == "4. Check" and fits(phone)
    phone.p.click(rs("save")); phone.p.wait_for_selector(".rs-big", timeout=15000); assert fits(phone)


@pytest.mark.parametrize("where", ["overview", "1", "2", "3", "4", "rotations", "coach"])
def test_set_up_accessible(page, where):
    own(page, {})
    if where == "coach": coach(page)
    elif where == "overview": page.go("#/programmes/recreational", demo="books"); page.p.wait_for_selector(".rs-big", timeout=20000)
    elif where == "rotations": page.go("#/programmes/recreational/teach/rotations", demo="books"); page.p.wait_for_selector(".rs-rot", timeout=20000)
    else:
        open_setup(page, int(where))
        if page.p.locator(".rs [data-rs=openset]").count(): page.p.click("[data-rs=openset] >> nth=0")
        if page.p.locator("[data-rs=help]").count(): page.p.click("[data-rs=help] >> nth=0")
    page.p.wait_for_timeout(600)
    page.p.add_script_tag(url=AXE)
    res = page.p.evaluate("""async () => (await axe.run(document, {resultTypes: ['violations']})).violations.filter(v => ['serious', 'critical'].includes(v.impact))
        .map(v => v.id + ': ' + v.help + ' (' + v.nodes.length + ') e.g. ' + v.nodes[0].target.join(' '))""")
    assert not res, "\n".join(res)


# ---------- a real save (the separate TEST database, a made-up club) ----------
def test_real_save_draft_and_coach_link(account, browser, base_url):
    """With a real login: the draft is kept, saving clears it, and the coach link opens without a login until it's replaced."""
    pg = account["page"]
    pg.go("#/home")
    r = pg.p.evaluate("""async sets => { const m = await import('./js/tools/rotation.js'), {fb} = await import('./js/firebase.js'), {A, fs, D} = await fb();
      const id = A.currentUser.uid, me = async () => (await fs.getDoc(fs.doc(D, 'clubs', id))).data(), out = {id};
      await m.recSource(true); const name = (await me()).name;
      await m.recSaveDraft({step: 3, draft: '{"a":1}', base: 'x', at: new Date().toISOString()}); out.draft = (await me()).recSetup.step;
      const map = {warm: 'Floor', cool: 'Floor', FF: 'Forward floor', BF: 'Backward floor', VT: 'Vault', BM: 'Beam', BA: 'Bars', FT: 'Fast track'};
      await m.recSave({sets, map, warmBy: {}, pattern: null, pieces: {VT: 'table', BM: 'beam', BA: 'bars', FT: 'fasttrack'}, term: {start: '2027-01-09', weeks: 12, halfTerm: '2027-02-15'}});
      const c = await me(); out.after = [c.recSetup, c.recTerm.start, JSON.parse(c.rotaJson).rec.classes.map(x => x.start), c.name === name];
      out.link = await m.recCoachLink(); out.again = await m.recCoachLink(); return out; }""", [{"days": ["Monday", "Tuesday"], "times": [960, 1020], "len": 60, "groups": 6, "warm": None, "cool": None, "names": [""] * 6}])
    assert r["draft"] == 3 and r["after"] == [None, "2027-01-09", [960, 1020], True]
    assert r["link"] == r["again"] and r["link"].startswith("?coach=" + r["id"])
    other = Page(browser, base_url, 390, 844)                              # a coach's phone: never signed in
    try:
        open_ = lambda link: (other.p.goto(f"{base_url}{link}&db=test"), other.p.wait_for_selector("#page h1", timeout=20000), other.p.inner_text("#page h1").lower())[-1]
        assert "run your class" in open_(r["link"])
        assert other.p.locator("[data-act=rec-run-set][data-k=day]").count() >= 2
        new = pg.p.evaluate("async () => (await import('./js/tools/rotation.js')).recCoachLink(true)")
        assert new != r["link"] and "replaced" in open_(r["link"]) and "run your class" in open_(new)
    finally:
        other.close()
