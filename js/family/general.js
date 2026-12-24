// NGL General League for families: opened with the club's General League code, like Pre-School, Schools and Recreational,
// and laid out like the Recreational family app (same styles: css/family-recreational.css, in General League blue).
//   Bottom tabs (hash #/family/general/<tab>):
//     book      My Skills Book: the General Skills Book (Levels 1-4) to fill in at home, in case the printed book goes missing
//     finals    Road to the National Finals (live page, 2027 rules)
//     league    2027 National League Table (live page)
//     results   2026 results
//     training  Training League
//   Skills Book ticks are kept on this phone only (localStorage 'nglgen-book'), never sent to NGL.
import { esc, modal as uiModal } from '../ui.js';
import { BOOK, APPARATUS, TICKS } from './general-book.js';

const BASE = '#/family/general';
const RQ = (q => (q.get('db') === 'test' ? '&db=test' : '') + (q.has('demo') ? '&demo' : ''))(new URLSearchParams(location.search));   // tests and sample data carry through to the results pages
const LIVE = 'results/2027.html?family=1' + RQ;
const I = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const SECTIONS = [
  {k: 'book', tab: 'Skills Book', icon: I('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5"/><path d="m9 9 2 2 4-4"/>')},
  {k: 'finals', tab: 'Finals', title: 'Road to the National Finals', src: LIVE + '#road', icon: I('<circle cx="12" cy="9" r="6"/><path d="M9 14.5 8 22l4-2 4 2-1-7.5"/>')},
  {k: 'league', tab: 'League table', title: '2027 National League Table', src: LIVE + '#league', icon: I('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M9 9v11"/>')},
  {k: 'results', tab: '2026 results', title: '2026 results', src: 'results/2026.html?family=1' + RQ, icon: I('<path d="M8 4h8v6a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8"/>')},
  {k: 'training', tab: 'Training', title: 'Training League', src: 'training-league/?view=table&embed=1', icon: I('<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>')}
];

function css(){
  if (!document.querySelector('link[data-fam-css="recreational"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/family-recreational.css'; l.dataset.famCss = 'recreational'; document.head.appendChild(l); }
  if (!document.querySelector('link[data-fam-css="general"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/family-general.css'; l.dataset.famCss = 'general'; l.onload = () => size(); document.head.appendChild(l); }
}

/* ---------- My Skills Book: kept on this phone only ---------- */
const KEY = 'nglgen-book';
const todayISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const fmt = iso => { try { return new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric'}); } catch (_) { return iso; } };
function book(){
  let p = null; try { p = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) {}
  if (!p || !Array.isArray(p.kids) || !p.kids.length) { p = {kids: [{id: 'k' + Date.now(), name: '', level: 1, ticks: {}, extra: {}, achieved: {}}]}; p.active = p.kids[0].id; save(p); }
  return p;
}
function save(p){ try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (_) {} }
const kid = p => p.kids.find(k => k.id === p.active) || p.kids[0];
const kidName = k => k.name || 'Your gymnast';
// ticks[level|apparatus|i] = 'b' | 's' | 'g' (highest tick reached); coach's choice lines are 'x0' and 'x1'
const tickOf = (k, L, a, i) => (k.ticks || {})[`${L}|${a}|${i}`] || '';
const rank = t => ({b: 1, s: 2, g: 3})[t] || 0;
function counts(k, L){
  const c = {b: 0, s: 0, g: 0, n: 0};
  APPARATUS.forEach(a => BOOK[L][a].forEach((_, i) => { c.n++; const r = rank(tickOf(k, L, a, i)); if (r >= 1) c.b++; if (r >= 2) c.s++; if (r >= 3) c.g++; }));
  return c;
}
function summary(p, club){
  return p.kids.map(k => `${kidName(k)}: NGL General Skills Book\n` + [1, 2, 3, 4].map(L => { const c = counts(k, L);
    return `Level ${L}: ${k.achieved && k.achieved[L] ? 'ACHIEVED ' + fmt(k.achieved[L]) + ' · ' : ''}Bronze ${c.b}/${c.n}, Silver ${c.s}/${c.n}, Gold ${c.g}/${c.n}` +
      APPARATUS.map(a => { const done = BOOK[L][a].map((s, i) => [s[0], tickOf(k, L, a, i)]).filter(x => x[1]);
        const ex = ['x0', 'x1'].map(x => [((k.extra || {})[`${L}|${a}|${x}`] || '').trim(), tickOf(k, L, a, x)]).filter(x => x[0] && x[1]);
        return done.length || ex.length ? `\n  ${a}: ` + done.concat(ex).map(([s, t]) => `${s} (${TICKS.find(x => x.k === t).n})`).join('; ') : ''; }).join(''); }).join('\n')).join('\n\n') +
    (club ? `\n\nClub: ${club}` : '');
}

function screenBook(ctx){
  const p = book(), k = kid(p), L = k.level || 1, c = counts(k, L), done = (k.achieved || {})[L];
  return `<p class="eyebrow">${esc(ctx.clubName || 'NGL General League')}</p><h1>My Skills Book</h1>
  <p class="muted" style="margin-top:-4px">The General Skills Book on your phone. Tick Bronze, Silver and Gold as your coach signs them off, so you always know where your gymnast is, even if the book goes missing.</p>
  <div class="kids">${p.kids.map(x => `<button class="chip ${x.id === k.id ? 'on' : ''}" data-gkid="${x.id}">${esc(kidName(x))}</button>`).join('')}<button class="chip" data-gact="addkid">+ Add a gymnast</button></div>
  <div class="field" style="max-width:360px"><label for="gname">Gymnast’s first name (optional)</label><input class="input" id="gname" value="${esc(k.name || '')}" placeholder="e.g. Ella" maxlength="30" autocomplete="off"></div>
  <div class="chips glv">${[1, 2, 3, 4].map(n => `<button class="chip ${n === L ? 'on' : ''}" data-glevel="${n}">Level ${n}${(k.achieved || {})[n] ? ' ✓' : ''}</button>`).join('')}</div>
  <div class="pnow" style="background:var(--rec)"><p class="eyebrow" style="color:#fff;opacity:.9">${done ? 'Level ' + L + ' achieved ' + esc(fmt(done)) : 'General Skills · Level ' + L}</p>
    <h2><span id="gkname">${esc(kidName(k))}</span> · Level ${L}</h2>
    <div class="gsum">${TICKS.map(t => `<span><i style="background:${t.c}"></i>${t.n} <b>${c[t.k]}/${c.n}</b></span>`).join('')}</div></div>
  <div class="gkey">${TICKS.map(t => `<div><i style="background:${t.c}">${t.n[0]}</i><span><b>${t.n} · ${t.t}</b>${t.d}</span></div>`).join('')}</div>
  ${APPARATUS.map(a => `<article class="card gapp"><h2>${a}</h2>
    ${BOOK[L][a].map(([s, w], i) => row(k, L, a, i, `<b>${esc(s)}</b><small>${esc(w)}</small>`)).join('')}
    ${['x0', 'x1'].map(x => row(k, L, a, x, `<input class="input gx" data-gx="${L}|${a}|${x}" value="${esc((k.extra || {})[`${L}|${a}|${x}`] || '')}" placeholder="Coach’s choice" maxlength="60" aria-label="Coach’s choice skill">`)).join('')}
  </article>`).join('')}
  <p class="muted" style="font-size:13px">${esc(BOOK[L].note)}</p>
  <div class="card"><h3 style="margin-top:0">Level ${L} achieved?</h3>
    <div class="btn-row" style="align-items:flex-end"><div class="field" style="margin:0"><label for="gdate">${done ? 'Achieved on' : 'Date achieved'}</label><input class="input" type="date" id="gdate" value="${done || todayISO()}" max="${todayISO()}"></div>
    <button class="btn" data-gact="achieve">${done ? 'Save date' : 'Record Level ' + L + ' as achieved'}</button>${done ? '<button class="btn ghost" data-gact="unachieve">Not achieved</button>' : ''}</div></div>
  <div class="card"><h3 style="margin-top:0">Keep a copy</h3><p class="muted">Saved on this phone only. NGL never sees it. Copy a summary to keep it somewhere safe, or send it to yourself.</p>
    <div class="btn-row"><button class="btn ghost small" data-gact="copy">Copy summary</button><a class="btn ghost small" href="mailto:?subject=${encodeURIComponent('NGL General Skills Book')}&body=${encodeURIComponent(summary(p, ctx.clubName))}">Email it to myself</a>${p.kids.length > 1 ? '<button class="btn ghost small" data-gact="delkid">Remove this gymnast</button>' : ''}</div><p class="note" id="gnote" aria-live="polite"></p></div>
  <div class="foot">${ctx.clubName ? esc(ctx.clubName) + ' · ' : ''}NGL General League · Questions about your gymnast’s progress? Please ask their coach.</div>`;
}
const row = (k, L, a, i, label) => { const t = tickOf(k, L, a, i);
  return `<div class="grow-row"><div class="gsk">${label}</div><div class="gticks">${TICKS.map(x => `<button class="gtick ${rank(t) >= rank(x.k) ? 'on' : ''}" style="--t:${x.c}" data-gtick="${L}|${a}|${i}|${x.k}" aria-pressed="${rank(t) >= rank(x.k)}" aria-label="${x.n}">${x.n[0]}</button>`).join('')}</div></div>`; };

function screenFrame(s){
  return `<div class="gframe-h"><p class="eyebrow">NGL General League</p><h1>${esc(s.title)}</h1></div>
    <iframe class="fg-frame${s.dark ? ' dark' : ''}" id="fgFrame" title="${esc(s.title)}" src="${s.src}"></iframe>`;
}

// No General League code on this phone yet: ask for it, as the other programmes do
function screenNoCode(){
  return `<div class="card" style="margin-top:8px"><p class="eyebrow">NGL General League</p><h1>Enter your club’s code</h1>
    <p class="muted">Your gymnast’s club gives you a General League code. It opens the General League in the NGL app: your gymnast’s Skills Book, the Road to the National Finals, the National League Table, results and the Training League.</p>
    <button class="btn" data-gact="addcode">Enter a code</button>
    <p class="muted" style="margin-top:14px">No code yet? Ask your gymnast’s club: clubs find their family codes in the NGL Club Hub, under My club. If your club isn’t in the NGL yet, tell them about it: registering is free at <a href="?join">club.nationalgymnasticsleague.co.uk</a>.</p></div>`;
}

function tabbar(on){
  return `<nav class="ftabbar" aria-label="General League"><div class="ftab-in">${SECTIONS.map(s => `<a class="ftab ${on === s.k ? 'active' : ''}" href="${BASE}/${s.k}" ${on === s.k ? 'aria-current="page"' : ''}>${s.icon}<span>${s.tab}</span></a>`).join('')}</div></nav>`;
}

let CTX = null;
export default async function render(ctx = {}){
  css(); CTX = ctx;
  if (!ctx.code) return `<div class="fr gen"><div class="screen">${screenNoCode()}</div></div>`;
  const k = (ctx.parts || [])[0], s = SECTIONS.find(x => x.k === k) || SECTIONS[0];
  return `<div class="fr gen" data-tab="${s.k}"><div class="screen">${s.k === 'book' ? screenBook(ctx) : screenFrame(s)}</div>${tabbar(s.k)}</div>`;
}

/* Live pages fill the screen above the tab bar and scroll inside themselves */
function size(){
  const f = document.getElementById('fgFrame'); if (!f) return;
  const top = f.getBoundingClientRect().top + window.scrollY, bar = document.querySelector('.fr .ftabbar');
  f.style.height = Math.max(420, window.innerHeight - top - (bar ? bar.offsetHeight : 0) - 8) + 'px';
}
async function redraw(){ const page = document.getElementById('famPage'); if (!page || !CTX) return; const y = window.scrollY; page.innerHTML = await render(CTX); after(CTX); window.scrollTo(0, y); }
function modal(html){ const bg = uiModal(`<div class="fr-in">${html}</div>`); bg.classList.add('fr-modal'); return bg; }

let WIRED = false;
export function after(){
  const page = document.getElementById('famPage'); if (page) page.classList.toggle('fg-wide', !!document.getElementById('fgFrame'));
  size();
  if (WIRED) return; WIRED = true;
  window.addEventListener('resize', size);
  document.addEventListener('input', e => {
    const p = () => book();
    if (e.target.id === 'gname' && e.target.closest('#famPage .gen')) { const b = p(); kid(b).name = e.target.value.trim(); save(b); const c = document.querySelector('#famPage .gen .kids .chip.on'), h = document.getElementById('gkname'); if (c) c.textContent = kidName(kid(b)); if (h) h.textContent = kidName(kid(b)); }
    if (e.target.matches && e.target.matches('#famPage .gen [data-gx]')) { const b = p(), k = kid(b); k.extra = k.extra || {}; k.extra[e.target.dataset.gx] = e.target.value; save(b); }
  });
  document.addEventListener('click', e => {
    const el = e.target.closest('#famPage .gen [data-gtick], #famPage .gen [data-glevel], #famPage .gen [data-gkid], #famPage .gen [data-gact], .fr-modal [data-gact="delkid-yes"]'); if (!el) return;
    const b = book(), k = kid(b);
    if (el.dataset.gtick) { const [L, a, i, t] = el.dataset.gtick.split('|'), key = `${L}|${a}|${i}`; k.ticks = k.ticks || {};
      // tap the highest tick again to take it off; otherwise set this tick (Silver means Bronze too, and so on)
      if (k.ticks[key] === t) { const lower = TICKS[TICKS.findIndex(x => x.k === t) - 1]; if (lower) k.ticks[key] = lower.k; else delete k.ticks[key]; } else k.ticks[key] = t;
      save(b); return redraw(); }
    if (el.dataset.glevel) { k.level = +el.dataset.glevel; save(b); return redraw(); }
    if (el.dataset.gkid) { b.active = el.dataset.gkid; save(b); return redraw(); }
    const act = el.dataset.gact;
    if (act === 'addcode') return import('../views/welcome.js').then(w => w.showParent());
    if (act === 'addkid') { const n = {id: 'k' + Date.now(), name: '', level: 1, ticks: {}, extra: {}, achieved: {}}; b.kids.push(n); b.active = n.id; save(b); return redraw(); }
    if (act === 'delkid') { modal(`<h2 style="margin-top:0">Remove ${esc(kidName(k))}?</h2><p class="muted">Their Skills Book ticks on this phone will be deleted.</p><div class="btn-row"><button class="btn" data-gact="delkid-yes" data-close>Remove</button><button class="btn ghost" data-close>Cancel</button></div>`); return; }
    if (act === 'delkid-yes') { b.kids = b.kids.filter(x => x.id !== k.id); b.active = b.kids[0] && b.kids[0].id; save(b); return redraw(); }
    if (act === 'achieve') { const d = (document.getElementById('gdate') || {}).value || todayISO(); k.achieved = k.achieved || {}; k.achieved[k.level || 1] = d; if ((k.level || 1) < 4 && !k.achieved[(k.level || 1) + 1]) k.level = (k.level || 1) + 1; save(b); return redraw(); }
    if (act === 'unachieve') { delete (k.achieved || {})[k.level || 1]; save(b); return redraw(); }
    if (act === 'copy') { navigator.clipboard.writeText(summary(b, CTX && CTX.clubName)).then(() => { const n = document.getElementById('gnote'); if (n) n.textContent = 'Copied. Paste it into a note or a message to yourself.'; }, () => {}); }
  });
}
