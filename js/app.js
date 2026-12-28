// NGL Club Hub: the app shell. One menu, one search, hash routes (#/section/sub)
// so every screen has its own link that can be shared or bookmarked.
import { ENV } from './config.js';
import api, { MODE } from './data.js';
import { showAuth } from './views/auth.js';
import { needGate, showGate, showWelcome } from './views/welcome.js';
import './actions.js';
import { svg, esc, toast } from './ui.js';
import { SEARCH } from './search.js';
import home from './views/home.js';
import competitions from './views/competitions.js';
import rules from './views/rules.js';
import programmes from './views/programmes.js';
import shop from './views/shop.js';
import club from './views/club.js';
import apps from './views/apps.js';
import help from './views/help.js';
import admin from './views/admin.js';
import groupbuy from './views/groupbuy.js';
import better from './views/better.js';
import tools from './tools/rotation.js';
import { openPaths } from './gate.js';
import judging from './views/judging.js';

const NAV = [
  ['home', 'Home', 'home', home],
  ['competitions', 'Competitions', 'comp', competitions],
  ['rules', 'Rules & resources', 'rules', rules],
  ['programmes', 'Programmes', 'prog', programmes],
  ['judging', 'Judging', 'table', judging],
  ['tools', 'Rotation Planner', 'plan', tools],
  ['shop', 'Shop & orders', 'shop', shop],
  ['groupbuy', 'Group Buying', 'group', groupbuy],
  ['better', 'Be Better', 'better', better],
  ['apps', 'Apps Store', 'apps', apps],
  ['club', 'My club', 'club', club],
  ['help', 'Help', 'help', help]
];
const $ = s => document.querySelector(s);
const CTX = {isAdmin: false, admin: null, needsVerify: false, staffOnly: false};

// Only the newest screen request is drawn: if a club clicks again while a slow screen is
// still loading, the older one is dropped instead of replacing the screen they asked for.
let RENDER_SEQ = 0;
async function render(){
  const my = ++RENDER_SEQ, stale = () => my !== RENDER_SEQ;
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  let key = parts[0] === 'admin' ? 'admin' : NAV.some(n => n[0] === parts[0]) ? parts[0] : 'home';
  // NGL team login with no club: only NGL Admin and Help (no sample club pages); "Back to the Club Hub" logs out so a club can log in
  if (CTX.staffOnly && key !== 'admin' && key !== 'help') { location.hash = '#/admin'; return; }
  const unpaid = CTX.staffOnly ? 0 : (await api.orders()).filter(o => o.status === 'awaiting-payment').length;
  if (stale()) return;
  $('#nav').innerHTML = CTX.staffOnly ? NAV.filter(n => n[0] === 'help').map(([k, l, i]) => `<a href="#/${k}" class="${k === key ? 'on' : ''}">${svg(i)}<span>${l}</span></a>`).join('')
    + `<a href="#/admin" class="admin-link ${key === 'admin' ? 'on' : ''}">${svg('club')}<span>NGL Admin</span></a>`
    + `<a href="#/home" class="back-hub" data-act="signout" title="Logs out of NGL Admin so you can log in as a club">${svg('home')}<span>Back to the Club Hub</span></a>`
    : NAV.map(([k, l, i]) => {
    const badge = (k === 'shop' && unpaid) ? `<span class="badge">${unpaid}</span>` : '';
    return `<a href="#/${k}" class="${k === key ? 'on' : ''}" ${k === key ? 'aria-current="page"' : ''}>${svg(i)}<span>${l}</span>${badge}</a>`;
  }).join('') + `<a href="#/admin" class="admin-link ${key === 'admin' ? 'on' : ''}" title="For NGL admin staff only">${svg('club')}<span>NGL Admin</span></a>`;   // always shown; staff log in with their own NGL account
  // phones: the menu scrolls sideways, so keep the current page's button in view
  if (matchMedia('(max-width:860px)').matches) { const on = $('#nav a.on'); if (on) on.scrollIntoView({block: 'nearest', inline: 'center'}); }
  const view = key === 'admin' ? admin : NAV.find(n => n[0] === key)[3];
  const html = await view(key === parts[0] ? parts.slice(1) : [], CTX);
  if (stale()) return;
  { const t = $('.top'); if (t) document.documentElement.style.setProperty('--topH', Math.round(t.getBoundingClientRect().bottom) + 'px'); }
  $('#page').innerHTML = html;
  document.dispatchEvent(new CustomEvent('ngl:rendered'));
  document.title = (key === 'home' ? '' : (key === 'admin' ? 'NGL Admin' : NAV.find(n => n[0] === key)[1]) + ' · ') + 'NGL Club Hub';
}

async function start(){
  const q0 = new URLSearchParams(location.search), fam = await import('./views/family.js');
  if (q0.has('coach')) return (await import('./views/coach.js')).showCoach();   // a club's coach link: no login, no download page
  // Came from an old family site or a club's QR code: keep what it brought (also on the phone, for Android's installed app)
  if (fam.hasArrival(q0)) { try { localStorage.setItem('ngl.pending', location.search); } catch (_) {} }
  if (q0.get('judge') === 'invite') { try { localStorage.setItem('ngl.judgeInvite', JSON.stringify({clubId: q0.get('jc') || '', club: q0.get('jn') || '', email: q0.get('je') || '', name: q0.get('jp') || ''})); localStorage.setItem('ngl.who', 'judge'); } catch (_) {}
    history.replaceState(null, '', location.pathname + (MODE === 'demo' ? '?demo&judge=new' : '') + '#/judge'); }
  if (needGate() && !q0.has('jgsync')) return showGate();                 // phones: download the app first (not for the JustGo sync tab)
  let pend = ''; try { pend = localStorage.getItem('ngl.pending') || ''; } catch (_) {}
  const qa = fam.hasArrival(q0) ? q0 : new URLSearchParams(pend);
  // The website's Club Login (?club), "Register your club" (#register), "reserve places" (#book-general) and Club Support (#support): always the club side, whatever family codes are saved here
  const famPage = location.hash.startsWith('#/family'), reg = location.hash === '#register', book = location.hash === '#book-general', support = location.hash === '#support', clubLink = (q0.has('club') && !famPage) || reg || book || support;
  if (!clubLink && fam.hasArrival(qa) && await fam.arrive(qa)) return fam.showFamily();
  // The website's Parent Login (?parent): the family Home (welcome, code box, saved programmes), even when a club is logged in here
  if (q0.has('parent') && !clubLink) return fam.showFamily();
  if (MODE === 'firebase' && location.hash.startsWith('#/family')) return fam.showFamily();   // a family page stays a family page on refresh
  // Parents: ?demo&family shows the family side with sample codes; a parent's own codes open it straight away
  if (MODE === 'demo' && new URLSearchParams(location.search).has('family')) { fam.seedDemo(); return fam.showFamily(); }
  // Judges (js/views/judge.js): ?demo&judge shows the Judging Pathway with a sample judge; Welcome > Judge remembers 'judge'
  if (MODE === 'demo' && q0.has('judge')) return (await import('./views/judge.js')).showJudge();
  if (MODE === 'firebase') {
    let u = null;
    try { u = await api.user(); } catch (e) { console.error(e); }
    let who0 = ''; try { who0 = localStorage.getItem('ngl.who') || ''; } catch (_) {}
    // Judging side: a #/judge link, or 'judge' remembered from Welcome > Judge while signed out. A signed-in login carries on below:
    // a club or NGL team login gets the Club Hub (the judge-only check further down still sends a judge with no club to judging).
    if (location.hash.startsWith('#/judge') || (who0 === 'judge' && !u && !clubLink)) return (await import('./views/judge.js')).showJudge();
    if (!u) { let who = ''; try { who = localStorage.getItem('ngl.who') || ''; } catch (_) {}
      if (q0.has('join')) { history.replaceState(null, '', location.pathname); return showAuth('register'); }   // "Find out how to join": club sign-up
      if (clubLink) return showAuth(reg || book ? 'register' : 'login', '', book ? 'Create your free account to see the 2027 competitions and reserve your places. One login for every NGL programme.' : '');
      if (fam.isParent()) return fam.showFamily();
      return who === 'club' ? showAuth() : showWelcome(); }   // first screen: Club or Parent
  }
  const c = await api.club(), lic = await api.licences();
  // A judge who logged in on the club screen: no club account and not NGL team, but a Judging Pathway profile, opens the judge side
  if (MODE === 'firebase' && c.none && !(await api.adminMe())) { const jg = await import('./views/judge.js'); if (await jg.hasProfile()) return jg.showJudge(); }
  let claimed = 0; try { claimed = await api.claimPending(); } catch (e) { console.warn('Earlier places not brought in', e.code || e); }
  CTX.admin = await api.adminMe(); CTX.isAdmin = !!CTX.admin; CTX.needsVerify = await api.needsVerify(); CTX.staffOnly = !!c.none && CTX.isAdmin;   // an NGL team login with no club (a brand-new club whose account is still saving is not)
  if (q0.has('jgsync') && CTX.isAdmin) import('./admin/jgsync.js').then(m => m.listen());   // the "Sync NGL sales" bookmark on MyBG
  const gates = CTX.staffOnly ? {} : await openPaths().catch(() => ({})), nOpen = Object.values(gates).filter(Boolean).length;   // the book gateway
  $('#clubCard').innerHTML = CTX.staffOnly ? `<b>NGL team</b><span>${esc(c.email)}</span>` : `<b>${esc(c.name)}</b><span>${nOpen ? nOpen + ' of ' + Object.keys(gates).length + ' programmes unlocked' : 'Buy books to unlock the tools'}</span>`;
  const who = CTX.staffOnly ? ((CTX.admin && CTX.admin.name) || c.email) : (c.contact || c.name || '');
  $('#who').innerHTML = `<span>${esc(who)}</span><div class="av">${esc(who.split(' ').map(w => w[0]).join('').slice(0, 2))}</div><button class="btn sm ghost" data-act="signout">${MODE === 'demo' ? 'Leave sample data' : 'Log out'}</button>`;
  if (ENV === 'sandbox') { $('#sandbox').hidden = false; $('#sandbox').textContent = 'SANDBOX · ' + (MODE === 'demo' ? 'sample data' : 'test database'); }
  if (book || support) history.replaceState(null, '', location.pathname + location.search + (book ? '#/competitions' : '#/better'));   // logged in: straight to what the website link promised
  window.NGL_RENDER = render;
  window.NGL_ONHASH = () => { render(); window.scrollTo(0, 0); };
  window.addEventListener('hashchange', window.NGL_ONHASH);
  SEARCH($('#q'), $('#res'));
  // Getting started ticks (saved on this device for now)
  document.addEventListener('click', e => { const a = e.target.closest('[data-tick]'); if (a) { const d = JSON.parse(localStorage.ngl_done || '{}'); d[a.dataset.tick] = 1; localStorage.ngl_done = JSON.stringify(d); } });
  render();
  if (claimed) setTimeout(() => toast(`We’ve added ${claimed} competition booking${claimed === 1 ? '' : 's'} your club made before joining. See Competitions → My places.`), 600);
}
start();

// Offline support (sw.js): the app and the music player still open on a reload without internet.
// Skipped in automated tests unless the address has ?sw.
if ('serviceWorker' in navigator && (!navigator.webdriver || new URLSearchParams(location.search).has('sw'))) {
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(reg => {
    let t = null;
    const send = () => { clearTimeout(t); t = setTimeout(() => { if (reg.active) reg.active.postMessage({cache: [location.href.split('#')[0], ...performance.getEntriesByType('resource').map(e => e.name)]}); }, 1500); };
    send(); document.addEventListener('ngl:rendered', send);
  }).catch(e => console.warn('Offline support not available', e));
}
