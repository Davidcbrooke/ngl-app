// The book gateway (Dave, 15 Dec 2026): a club's first PAID order of a pathway's book opens that pathway's tools.
// Books are sold in batches of 50 or more, so that is the smallest order (older, smaller paid orders still count). The Rotation Planner sits outside this and is open to every club. Family codes already shared
// with parents keep working; a club without books just can't see or share its code in the hub.
// General League is open to every club (Dave, 24 Dec 2026): results are behind the code, so every club needs one for its families.
// These locks are on screen only; they are not enforced by the database rules.
import api from './data.js';
import PRICES, { batches } from './prices.js';
import { esc, ic, gbp } from './ui.js';

export const BOOK = {preschool: 'pspass', schools: 'schbook', recreational: 'recbook', general: 'gbook'};
export const bought = (orders, k) => orders.some(o => ['paid', 'sent'].includes(o.status) && (o.lines || []).some(l => l.k === BOOK[k]));

// {preschool: true|false, ...}. NGL admins see everything; sample data is locked unless the address has ?demo&books.
export async function openPaths(){
  const all = v => Object.fromEntries(Object.keys(BOOK).map(k => [k, v]));
  if (api.mode === 'demo') return {...all(new URLSearchParams(location.search).has('books')), general: true};
  if (await api.isAdmin().catch(() => false)) return all(true);
  const orders = await api.orders();
  return {...Object.fromEntries(Object.keys(BOOK).map(k => [k, bought(orders, k)])), general: true};
}

// What each locked screen is, by pathway / tab / sub-page
const LOCKS = {
  'preschool/teach/': ['Term planner', 'Your terms week by week, with the themes and both books’ skills.'],
  'preschool/families/': ['Family app', 'One link, QR poster and flyers so parents can follow the theme and skills at home.'],
  'schools/teach/secondary': ['Secondary planner', 'Builds a full block of PE lessons from the Secondary Awards Books, around the equipment each school has.'],
  'schools/compete/': ['Graduations', 'Add your Graduation events, show them to families and order the medals.'],
  'schools/families/': ['Schools family app', 'One club code so families can watch the routines and see your Graduations.'],
  'recreational/families/': ['Family app', 'One club code so parents can follow the programme at home.']
};
export const lockFor = (k, tab, sub) => LOCKS[`${k}/${tab}/${sub || ''}`];

export const bookName = k => PRICES.products.find(x => x.k === BOOK[k]).n;
export function lockCard(p, [title, text]){
  const b = PRICES.products.find(x => x.k === BOOK[p.k]);
  return `<div class="card" data-gate="${p.k}" style="text-align:center;padding:36px 20px;border-top:5px solid ${p.c}">${ic('book', p.c)}
    <h2 style="margin:12px 0 6px">🔒 ${esc(title)}</h2><p class="lead">${esc(text)}</p>
    <p><b>Opens with your first paid order of ${esc(b.n)}</b> (from ${gbp(batches(b.k).at(-1).unit)} each, in batches of 50 or more).</p>
    <a class="btn" href="#/shop">Buy books to unlock</a></div>`;
}
