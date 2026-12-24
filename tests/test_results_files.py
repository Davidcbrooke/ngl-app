"""NGL Admin > Results > Results files (add, replace, remove) and the database store behind it (js/admin/results-store.js)."""
import json

FAKE = """// in-memory stand-in for js/firebase.js
const docs = window.DOCS = {};
class Bytes { constructor(u){ this.u = u; } toUint8Array(){ return this.u; } static fromUint8Array(u){ return new Bytes(u); } }
const snap = id => ({exists: () => id in docs, data: () => docs[id]});
const fs = {Bytes, collection: () => 'c', doc: (_, c, id) => id, serverTimestamp: () => null, getDocsFromServer: async () => Object.keys(docs).map(snap),
  deleteDoc: async id => { delete docs[id]; }, runTransaction: (_, f) => f({get: async id => snap(id), set: (id, v) => { docs[id] = v; }})};
export const fb = async () => ({fs, D: {}, A: {currentUser: {email: 'auto@example.com'}}});
export const authMessage = () => '', inviteLogin = () => {};"""

ELEVIEN = {"name": "Sample", "date": "2027-02-07", "sheets": [{"apparatus": "Vault", "entries": [{"memberId": "100001", "score": 12.5}]}]}


def files(page):
    page.go("#/admin/results/files", demo=True)
    page.p.wait_for_selector("#rsFileList", timeout=20000)
    page.p.wait_for_timeout(300)


def add(page, *names_and_data):
    page.p.set_input_files("#rsFiles", [{"name": n, "mimeType": "application/octet-stream", "buffer": d if isinstance(d, bytes) else json.dumps(d).encode()} for n, d in names_and_data])
    page.p.click("#rsUpForm button[type=submit]")
    page.p.wait_for_selector("#rsUpLog p", timeout=20000)
    return page.p.inner_text("#rsUpLog")


def test_add_results_files(page):
    files(page)
    log = add(page, ("NGL_Sample_2027-02-07.json", ELEVIEN), ("holiday.json", {"a": 1}), ("notes.txt", b"hello"), ("broken.xlsx", b"\x00\x01"))
    assert "NGL_Sample_2027-02-07.json: Added to General League results." in log
    assert log.count("Not added.") == 3
    assert "NGL_Sample_2027-02-07.json" in page.p.inner_text("#rsFileList")


def test_replace_and_remove_ask_first(page):
    asked = []
    page.p.on("dialog", lambda d: (asked.append(d.message), d.dismiss() if len(asked) == 1 else d.accept()))
    files(page)
    add(page, ("A_2027-01-01.json", ELEVIEN))
    page.p.evaluate("document.querySelector('#rsUpLog').innerHTML = ''")
    assert "Not replaced." in add(page, ("A_2027-01-01.json", ELEVIEN)) and "Replace this file?" in asked[0]
    page.p.click("[data-act=rs-file-del][data-path$='A_2027-01-01.json']")
    page.p.wait_for_function("!document.querySelector('#rsFileList').innerText.includes('A_2027')")
    assert "can’t be undone" in asked[1]
    assert page.p.locator("[data-act=rs-file-del][data-path='corrections.json']").count() == 0   # corrections can't be removed by accident


def test_files_tab_fits_a_phone(phone):
    files(phone)
    assert phone.p.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")


def test_store_saves_and_stops_two_people_overwriting(page):
    page.p.route("**/js/firebase.js", lambda r: r.fulfill(content_type="text/javascript", body=FAKE))
    page.p.goto(page.base + "tests/conftest.py")            # a plain page on the same address, without the app
    r = page.p.evaluate("""async e => { const s = await import('/js/admin/results-store.js'), enc = x => new TextEncoder().encode(JSON.stringify(x)), out = {};
      out.rev1 = await s.save('corrections.json', {a: {name: 'Zoë'}}, 0);
      out.rev2 = await s.save('corrections.json', {b: 2}, 1);
      out.clash = await s.save('corrections.json', {c: 3}, 1).catch(x => x.message);
      out.kept = s.json((await s.allFiles())['corrections.json'].data);
      out.big = await s.save('x.json', new Uint8Array(1000001)).catch(x => x.message);
      await s.save('elevien-data-2027/x.json', {z: 'Zoë'});
      out.accent = s.json((await s.allFiles())['elevien-data-2027/x.json'].data).z; out.ids = Object.keys(window.DOCS);
      await s.remove('elevien-data-2027/x.json'); out.after = Object.keys(await s.allFiles());
      out.g27 = s.place('x.json', enc(e), 'general'); out.p27 = s.place('x.json', enc(e), 'performance'); out.g26 = s.place('x.json', enc({...e, date: '2026-03-01'}), 'general');
      return out; }""", ELEVIEN)
    assert (r["rev1"], r["rev2"]) == (1, 2)
    assert "Someone else has just changed this" in r["clash"] and r["kept"] == {"b": 2}
    assert "too big" in r["big"] and r["accent"] == "Zoë"
    assert r["ids"] == ["corrections.json", "elevien-data-2027~x.json"] and r["after"] == ["corrections.json"]
    assert (r["g27"], r["p27"], r["g26"]) == ("elevien-data-2027/x.json", "elevien-data-2027-performance/x.json", "elevien-data/x.json")
