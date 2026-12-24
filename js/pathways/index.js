// One model for every pathway (DESIGN.md 6a): the same six tabs, same order, same names.
// Each pathway module supplies the content; anything it doesn't supply yet shows the standard "Coming" card.
import { esc, ic, gbp, pill } from '../ui.js';
import PRICES, { batches } from '../prices.js';

export const PTABS = [
  ['overview', 'Overview', 'home'],
  ['teach', 'Teach', 'plan'],
  ['awards', 'Awards', 'book'],
  ['compete', 'Compete', 'comp'],
  ['families', 'Families', 'fam'],
  ['licence', 'Prices', 'club']
];

export const coming = (p, tab, text, today) => `<div class="card" style="text-align:center;padding:36px 20px">${ic(PTABS.find(t => t[0] === tab)[2], p.c)}
  <h2 style="margin-top:12px">${esc(p.n)}: ${esc(PTABS.find(t => t[0] === tab)[1])}</h2>
  <p class="lead">${text || 'Coming soon.'}</p>${today ? `<a class="btn ghost" href="${today}" target="_blank" rel="noopener">Use it in today’s hub ↗</a>` : ''}</div>`;

// No licence fees (11 Dec 2026): the Prices tab of every live programme. NGL makes its money on the books;
// the programme, lesson plans and family app come with them (what = '': nothing is locked, as in the General League). Items listed straight from the price list.
export function noFeeCard(p, what, extra = ''){
  const items = PRICES.products.filter(x => x.path === p.k);
  return `<div class="card" style="border-left:4px solid ${p.c};margin-bottom:16px"><h2>${what ? 'Buy books, unlock the tools' : 'No licence fee'}</h2>
    <p class="lead">There’s nothing to pay to join. ${what ? 'Your first paid book order opens ' + esc(what) + '.' : 'Competitions, rules, results, the Training League and your parents’ code are open to every club.'}</p>
    <table><tr><th>Item</th><th>Your price</th><th></th></tr>${items.map(x => `<tr><td><b>${esc(x.n)}</b><br><small style="color:var(--muted)">${esc(x.d || '')}</small></td><td>${x.batch ? batches(x.k).map(b => `${b.qty.toLocaleString('en-GB')}: <b>${gbp(b.unit)}</b> each`).join('<br>') : `<b>${gbp(x.price)}</b> each`}</td><td></td></tr>`).join('')}</table>
    <p class="lead" style="font-size:13px;margin:10px 0 0">Books come in batches of 50, and the price per book drops at 200, 500 and 1,000. No VAT on books, medals and certificates. Postage: ${PRICES.postage.bands.map(b => b.upTo ? gbp(b.price) + ' up to ' + b.upTo + ' items' : gbp(b.price) + ' over that').join(' · ')}.</p>
    <div class="btn-row" style="margin-top:12px"><a class="btn" href="#/shop">Order in the shop</a>${extra}</div></div>`;
}

// Licence status banner shown at the top of every pathway tab
export function licenceBanner(p, L){
  if (['live', 'waived'].includes(L.status)) return '';
  if (L.status === 'soon') return `<div class="card" style="border-left:4px solid ${p.c};margin-bottom:16px"><div class="row" style="border:0"><div class="grow"><b>${esc(p.n)} is ${esc(L.label.toLowerCase())}</b><small>Register interest and we’ll tell you first.</small></div><button class="btn sm ghost" disabled title="Coming soon">Register interest</button></div></div>`;
  return `<div class="card" style="border-left:4px solid ${p.c};margin-bottom:16px"><div class="row" style="border:0"><div class="grow"><b>You’re exploring ${esc(p.n)}</b><small>See everything first; it all opens once your club is registered on the Club Hub.</small></div><a class="btn sm" href="#/programmes/${p.k}/licence">Prices</a></div></div>`;
}

// Load an old-style script (sets a global) once
const loaded = {};
export const loadScript = src => loaded[src] || (loaded[src] = new Promise((res, rej) => {
  const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { delete loaded[src]; rej(new Error('Could not load ' + src)); };
  document.head.appendChild(s);
}));

// Print a block of HTML on its own (term calendars, QR posters). The app is hidden while printing.
export function printHTML(html, title){
  let pa = document.getElementById('printArea');
  if (!pa) { pa = document.createElement('div'); pa.id = 'printArea'; document.body.appendChild(pa); }
  pa.innerHTML = html; document.body.classList.add('printing');
  const t = document.title; if (title) document.title = title;
  const imgs = [...pa.querySelectorAll('img')].filter(i => !i.complete);
  let done = false; const go = () => { if (done) return; done = true;
    pa.querySelectorAll('[data-fit]').forEach(el => { let f = parseFloat(getComputedStyle(el).fontSize), k = 0; while (el.scrollHeight > el.clientHeight + 1 && k++ < 14) { f *= .94; el.style.fontSize = f + 'px'; } });
    window.print(); document.title = t; document.body.classList.remove('printing'); };
  if (!imgs.length) go(); else { Promise.all(imgs.map(i => new Promise(r => { i.onload = i.onerror = r; }))).then(go); setTimeout(go, 4000); }
}
