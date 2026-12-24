// Results behind the code. Loaded FIRST by results/2026.html and results/2027.html.
// Those pages were written to read result files from the public GYMNASTICS-RESULTS repo. This file answers the same requests from
// the Club Hub database instead (resultsFiles/{id} = {path, data: bytes, or plain text}), so the pages themselves are unchanged and nothing is
// ever fetched from GitHub. The database only answers (firestore.rules):
//   - the NGL team, and every registered club when logged in
//   - a family whose General League code is active: the phone signs in anonymously and hands the code over (familyAccess/{uid}),
//     and the rules check that code on every read, so switching a code off locks the results straight away
// ?demo shows made-up results and never touches the database.
(function(){
  'use strict';
  var HOST = /^https:\/\/(?:raw\.githubusercontent\.com|api\.github\.com\/repos)\/Davidcbrooke\/GYMNASTICS-RESULTS\/(?:main\/|contents\/)?([^?]*)/i;
  var real = window.fetch.bind(window), q = new URLSearchParams(location.search), store = null;

  function codes(){ try { return JSON.parse(localStorage.getItem('ngl.family') || '[]').filter(function(x){ return x.programme === 'general' && x.code; }).map(function(x){ return x.code; }); } catch (_) { return []; } }
  function toMap(snap){ var m = {}; snap.forEach(function(d){ var x = d.data(); m[x.path] = typeof x.data === 'string' ? new TextEncoder().encode(x.data) : x.data.toUint8Array(); }); return m; }
  function locked(reason){ var e = new Error(reason); e.locked = reason; return e; }
  var denied = function(e){ return e && e.code === 'permission-denied'; };

  async function load(){
    if (q.has('demo')) return (await import('./sample.js')).default();
    var F = await (await import('../js/firebase.js')).fb(), fs = F.fs;
    await F.A.authStateReady();
    if (F.A.currentUser && !F.A.currentUser.isAnonymous) {
      try { return toMap(await fs.getDocsFromServer(fs.collection(F.D, 'resultsFiles'))); } catch (e) { if (!denied(e)) throw e; }
    }
    var list = codes();
    if (!list.length) throw locked('code');
    // Families: a second, separate sign-in, so it can never disturb a club's own login on the same device
    var app = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'), cfg = (await import('../js/config.js')).FIREBASE;
    var a = app.getApps().find(function(x){ return x.name === 'family'; }) || app.initializeApp(cfg, 'family');
    var A = F.auth.getAuth(a), D = fs.getFirestore(a);      // memory only: results are not kept on the phone
    await A.authStateReady();
    if (!A.currentUser) await F.auth.signInAnonymously(A);
    for (var i = 0; i < list.length; i++) {
      try {
        await fs.setDoc(fs.doc(D, 'familyAccess', A.currentUser.uid), {code: list[i], at: fs.serverTimestamp()});
        return toMap(await fs.getDocsFromServer(fs.collection(D, 'resultsFiles')));
      } catch (e) { if (!denied(e)) throw e; }
    }
    throw locked('code');
  }

  var WORDS = {
    code: ['Enter your club’s code', 'Results are only for NGL families and clubs. Open the NGL app and enter the General League code your gymnast’s club gave you.'],
    error: ['Results didn’t load', 'Check your internet connection and try again.']
  };
  function show(kind){
    var put = function(){
      var w = WORDS[kind], d = document.createElement('div'); d.id = 'resultsLocked'; d.setAttribute('role', 'alert');
      d.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#f4f4f8;display:flex;align-items:center;justify-content:center;padding:24px;font-family:Roboto,Arial,sans-serif;text-align:center;color:#28225c';
      d.innerHTML = '<div style="max-width:420px"><h1 style="font-size:24px;margin:0 0 10px">' + w[0] + '</h1><p style="font-size:16px;line-height:1.5;margin:0 0 18px">' + w[1] + '</p>' +
        (kind === 'code' ? '<a href="/?parent" target="_top" style="' : '<a href="" style="') + 'display:inline-block;background:#c6152e;color:#fff;padding:12px 22px;border-radius:999px;font-weight:700;text-decoration:none">' + (kind === 'code' ? 'Enter a code' : 'Try again') + '</a></div>';
      if (!document.getElementById('resultsLocked')) document.body.appendChild(d);
    };
    if (document.body) put(); else document.addEventListener('DOMContentLoaded', put);
  }
  function files(){
    return store = store || load().catch(function(e){ console.warn('Results:', e.locked || e.code || e); show(e.locked || 'error'); return {}; });
  }
  function b64(u8){ var s = ''; for (var i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); }
  function json(x){ return new Response(JSON.stringify(x), {status: 200, headers: {'Content-Type': 'application/json'}}); }

  window.fetch = async function(input, init){
    var url = typeof input === 'string' ? input : input.url, m = HOST.exec(url);
    if (!m) return real(input, init);
    if (init && init.method && init.method !== 'GET') return new Response('', {status: 405});
    var path = decodeURIComponent(m[1]).replace(/\/$/, ''), map = await files(), names = Object.keys(map);
    if (/^https:\/\/raw/i.test(url)) return map[path] ? new Response(map[path], {status: 200}) : new Response('', {status: 404});
    if (map[path]) return json({type: 'file', name: path.split('/').pop(), content: b64(map[path])});
    var pre = path ? path + '/' : '';
    var inDir = names.filter(function(n){ return n.indexOf(pre) === 0 && n.slice(pre.length).indexOf('/') < 0; });
    return inDir.length || !path ? json(inDir.map(function(n){ return {type: 'file', name: n.slice(pre.length)}; })) : new Response('', {status: 404});
  };
})();
