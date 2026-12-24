"""Results behind the code, against the real rules on the TEST database (ngl-club-hub-test).
Permanent made-up fixtures there: familyCodes/AUTOTEST-OFF (switched off), familyCodes/AUTOTEST-OLD (expired yesterday or earlier),
resultsFiles/autotest = {path: 'autotest.json', data: '{"gymnast":"Ava Sample"}'}."""
import json
import pytest

# Runs each step as a family phone (anonymous sign-in, own app instance) and says 'ok' or the error code
FAMILY = """async ({codes, club}) => {
  const {fb} = await import('./js/firebase.js'); const F = await fb(), fs = F.fs;
  const app = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'), cfg = (await import('./js/config.js')).FIREBASE;
  if (cfg.projectId !== 'ngl-club-hub-test') throw new Error('Not the TEST database');
  const a = app.initializeApp(cfg, 'fam' + Math.random()), A = F.auth.getAuth(a), D = fs.getFirestore(a), out = {};
  const t = async (k, f) => { try { await f(); out[k] = 'ok'; } catch (e) { out[k] = e.code || String(e); } };
  const results = () => fs.getDocsFromServer(fs.collection(D, 'resultsFiles'));
  await t('signed out', results);
  await F.auth.signInAnonymously(A); const uid = A.currentUser.uid, mine = fs.doc(D, 'familyAccess', uid);
  await t('no code', results);
  for (const [k, c] of Object.entries(codes)) {
    await t(k + ': hand over', () => fs.setDoc(mine, {code: c, at: fs.serverTimestamp()}));
    await t(k + ': results', results);
    await t(k + ': take back', () => fs.deleteDoc(mine));
    await t(k + ': results after', results);
  }
  await fs.setDoc(mine, {code: codes.good, at: fs.serverTimestamp()});
  await t('extra fields', () => fs.setDoc(mine, {code: codes.good, at: fs.serverTimestamp(), owner: true}));
  await t("someone else's access", () => fs.setDoc(fs.doc(D, 'familyAccess', club), {code: codes.good, at: fs.serverTimestamp()}));
  await t('read access list', () => fs.getDocsFromServer(fs.collection(D, 'familyAccess')));
  await t('write results', () => fs.setDoc(fs.doc(D, 'resultsFiles', 'autotest-hack'), {path: 'x', data: 'x'}));
  await t('delete results', () => fs.deleteDoc(fs.doc(D, 'resultsFiles', 'autotest-hack')));
  await t('read a club', () => fs.getDocFromServer(fs.doc(D, 'clubs', club)));
  await t('become a club', () => fs.setDoc(fs.doc(D, 'clubs', uid), {name: 'AUTOTEST anon', contact: 'x', email: 'x@example.com'}));
  await t('make a code', () => fs.setDoc(fs.doc(D, 'familyCodes', 'AUTOTEST-ANON'), {programme: 'general', clubId: uid, clubName: 'x', status: 'active', createdAt: fs.serverTimestamp()}));
  await t('list codes', () => fs.getDocsFromServer(fs.collection(D, 'familyCodes')));
  await t('list orders', () => fs.getDocsFromServer(fs.collection(D, 'orders')));
  await A.currentUser.delete();
  return out;
}"""
NO = "permission-denied"


@pytest.fixture(scope="module")
def club(account):
    return account["page"].p.evaluate("""async () => { const d = await import('./js/data.js'), {fb} = await import('./js/firebase.js'), F = await fb(), fs = F.fs;
      const S = d.store || d.db || d.data || d.default || Object.values(d).find(x => x && x.makeCode);
      const c = {uid: F.A.currentUser.uid, good: await S.generalCode(), schools: await S.makeCode('schools')};
      const t = async f => { try { await f(); return 'ok'; } catch (e) { return e.code || String(e); } };
      c.read = await t(() => fs.getDocsFromServer(fs.collection(F.D, 'resultsFiles')));
      c.write = await t(() => fs.setDoc(fs.doc(F.D, 'resultsFiles', 'autotest-hack'), {path: 'x', data: 'x'}));
      c.fixtures = (await Promise.all(['AUTOTEST-OFF', 'AUTOTEST-OLD'].map(x => fs.getDocFromServer(fs.doc(F.D, 'familyCodes', x))))).map(s => s.exists() && s.data().programme === 'general');
      return c; }""")


def test_registered_club_reads_results_but_cannot_change_them(club):
    assert club["read"] == "ok"
    assert club["write"] == NO


def test_only_an_active_general_code_opens_results(page, club):
    assert club["fixtures"] == [True, True], "made-up AUTOTEST-OFF / AUTOTEST-OLD codes are missing from the test database"
    page.go()
    r = page.p.evaluate(FAMILY, {"club": club["uid"], "codes": {"good": club["good"], "schools": club["schools"], "off": "AUTOTEST-OFF", "old": "AUTOTEST-OLD", "made up": "NOPE-0000"}})
    allowed = {"good: hand over", "good: results", *(f"{k}: take back" for k in ("good", "schools", "off", "old", "made up"))}
    assert {k for k, v in r.items() if v == "ok"} == allowed, r
    assert {v for k, v in r.items() if k not in allowed} == {NO}, r


def test_family_and_club_see_a_result_in_the_real_page(page, club, account):
    get = "async () => (await fetch('https://raw.githubusercontent.com/Davidcbrooke/GYMNASTICS-RESULTS/main/autotest.json')).text()"
    page.p.goto(page.base + "results/2027.html?db=test")
    page.p.evaluate("v => localStorage.setItem('ngl.family', v)", json.dumps([{"code": club["good"], "programme": "general"}]))
    page.p.reload()
    assert json.loads(page.p.evaluate(get)) == {"gymnast": "Ava Sample"}
    assert page.p.locator("#resultsLocked").count() == 0
    p = account["page"].ctx.new_page()
    p.goto(page.base + "results/2027.html?db=test")
    assert json.loads(p.evaluate(get)) == {"gymnast": "Ava Sample"}
    p.close()
