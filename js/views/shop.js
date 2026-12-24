import api from '../data.js';
import { esc, gbp, date, dot, pill, tabs, head, ic, path } from '../ui.js';
import { basket, totals } from '../actions.js';
import PRICES, { batches } from '../prices.js';
import { BOOK, openPaths } from '../gate.js';
import { PATHWAYS } from '../config.js';

const TABS = [['', 'Shop'], ['orders', 'Orders & receipts']];
const LEAD = 'One shop for every programme. Pay securely when you order.';

const canCancel = o => o.status === 'awaiting-payment' && o.kind !== 'groupbuy';   // group-buying invoices are NGL's

export default async function shop([sub = '', id, ...rest]){
  if (sub === 'orders' && id) return orderPage(id);
  // Group buying: staff kit with the club's logo, ordered every quarter (js/shop/groupbuy-order.js)
  // Group Buying has its own place on the menu now (#/groupbuy); old links still open it
  if (sub === 'groupbuy') return (await import('./groupbuy.js')).default([id, ...rest]);
  const [orders, products, lic, open] = await Promise.all([api.orders(), api.products(), api.licences(), openPaths()]);
  let body;
  if (sub === 'orders') {
    const owed = orders.filter(o => o.status === 'awaiting-payment').reduce((a, o) => a + o.total, 0);
    body = !orders.length ? `<div class="card empty">No orders yet. <a href="#/shop">Go to the shop</a></div>` :
    `<div class="grid g4" style="margin-bottom:16px"><div class="card stat"><b>${gbp(owed)}</b><span>Not paid yet</span></div></div>
    <div class="card"><table><tr><th>Date</th><th>Ref</th><th>Programme</th><th>Details</th><th>Total</th><th>Status</th><th></th></tr>
    ${orders.map(o => { const unpaid = o.status === 'awaiting-payment';
      return `<tr><td>${date(o.date, {day:'numeric', month:'short'})}</td><td><a href="#/shop/orders/${esc(o.id)}"><b>${esc(o.id)}</b></a></td><td>${dot(o.path)} ${esc((path(o.path) || {n: ''}).n)}</td><td>${esc(o.details)}</td><td>${gbp(o.total)}</td>
      <td>${o.status === 'on-hold' ? pill('On hold: NGL is checking', 'warn') : pill(unpaid ? 'Not paid' : o.status === 'sent' ? 'Sent' : 'Paid', unpaid ? 'red' : 'ok')}</td><td style="white-space:nowrap">${unpaid ? `<button class="btn sm" data-act="pay" data-order="${esc(o.id)}">Finish payment</button>${canCancel(o) ? ` <button class="btn sm ghost" data-act="cancel-order" data-order="${esc(o.id)}">Cancel</button>` : ''}` : `<button class="btn sm ghost" data-act="invoice" data-order="${esc(o.id)}">Receipt</button>`}</td></tr>`; }).join('')}</table></div>
    <p class="lead" style="margin-top:12px">You pay when you order: card, Apple Pay, Google Pay or Pay by bank. Stripe emails each receipt.</p>`;
  } else {
    const bk = basket.get(), t = totals(bk);
    // One section per pathway, in the pathway order: the book first (it unlocks the tools), then everything that goes with it
    const secs = PATHWAYS.filter(p => products.some(x => x.path === p.k)), kit = products.find(x => x.k === 'kit');
    body = `<div class="paths" style="margin-bottom:16px">${secs.map(p => `<button type="button" class="chip" style="--c:${p.c}" data-act="shop-jump" data-v="${p.k}"><span class="dot" style="background:${p.c};display:inline-block;margin-right:6px"></span>${esc(p.n)}</button>`).join('')}${kit ? '<button type="button" class="chip" data-act="shop-jump" data-v="kit">Staff kit</button>' : ''}</div>
    <div class="grid shopgrid"><div>${secs.map(p => section(p, products.filter(x => x.path === p.k), open[p.k], lic)).join('')}
      ${kit ? `<section id="shop-kit" class="shopsec" style="--c:var(--navy)"><h2>Staff kit</h2><div class="grid g3"><div class="card">${ic('book', 'var(--navy)')}<p style="margin:10px 0 2px"><b>${esc(kit.n)}</b></p><small style="color:var(--muted)">${esc(kit.d)}</small><p style="margin:8px 0 0"><a class="btn sm" href="#/groupbuy">Order staff kit</a></p></div></div></section>` : ''}</div>
    <div class="card basket"><h2>Your basket</h2>${bk.length ? bk.map(l => `<div class="row"><div class="grow"><b>${esc(l.n)}</b><small>${gbp(l.unit)} each</small></div>
      <div class="qty"><button data-act="inc" data-prod="${l.k}" data-by="-1" aria-label="Fewer">−</button><b>${l.qty}</b><button data-act="inc" data-prod="${l.k}" data-by="1" aria-label="More">+</button></div></div>`).join('') +
      `<div class="row"><div class="grow">Postage</div><b>${gbp(t.post)}</b></div><div class="row"><div class="grow"><b>Total</b></div><b>${gbp(t.total)}</b></div>
      <button class="btn" style="width:100%;justify-content:center;margin-top:10px" data-act="checkout">Place order</button>` : '<p class="empty">Your basket is empty.</p>'}</div></div>`;
  }
  return head('Shop & orders', LEAD) + tabs(TABS, sub, '#/shop') + body;
}

function section(p, items, isOpen, lic){
  const book = BOOK[p.k], list = [...items].sort((a, b) => (b.k === book) - (a.k === book));
  return `<section id="shop-${p.k}" class="shopsec" style="--c:${p.c}"><h2>${esc(p.n)}</h2><div class="grid g3">${list.map(x => { const n = x.k === 'psposter' ? 1 : 10;
    return `<div class="card">${ic('book', p.c)}<p style="margin:10px 0 2px"><b>${esc(x.n)}</b></p><small style="color:var(--muted)">${esc(x.d)}</small>
      ${x.k === book && p.k !== 'general' ? `<p style="margin:8px 0 0">${isOpen ? pill('Tools unlocked', 'ok') : pill('🔓 Unlocks the ' + p.n + ' tools', 'warn')}</p>` : ''}
      ${x.batch ? `<p style="margin:8px 0 6px"><small style="color:var(--muted)">Sold in batches. The more you order, the less each book costs.</small></p><div class="batches">${batches(x.k).map(b => `<button class="batch" data-act="add" data-prod="${x.k}" data-qty="${b.qty}" aria-label="Add ${b.qty} to basket at ${gbp(b.unit)} each"><b>${b.qty.toLocaleString('en-GB')}</b><span>${gbp(b.unit)} each</span><small>${b.off ? 'Save ' + b.off + '%' : 'Add'}</small></button>`).join('')}</div></div>`
        : `<p style="margin:8px 0 0"><b>${gbp(x.price)} each</b></p><button class="btn sm" style="margin-top:8px" data-act="add" data-prod="${x.k}" data-qty="${n}">Add ${n} to basket</button></div>`}`; }).join('')}</div>
    ${p.k === 'preschool' ? packs(lic.preschool || {}) : ''}</section>`;
}

// Pre-School lesson plan packs (Dave, 15 Dec 2026): week 1 is a free sample, every other week is bought here.
// Each is its own order (VAT on packs, nothing posted) and unlocks the plans as soon as it's paid.
function packs(L){
  const P = PRICES.packs.preschool, owned = L.packs || {}, c = path('preschool').c;
  return `<h3 style="margin:18px 0 4px">Lesson plan packs</h3>
    <p class="lead">Week 1 is a free sample in <a href="#/programmes/preschool/teach/plans">Lesson plans</a>. Each pack unlocks its weekly plans and Instagram posts as soon as it’s paid. Prices + VAT.</p>
    <div class="grid g3">${Object.entries(P.items).map(([k, x]) => `<div class="card">${ic('book', c)}<p style="margin:10px 0 2px"><b>${esc(x.n)}</b></p><small style="color:var(--muted)">${esc(x.d)}</small>
      <p style="margin:8px 0 0"><b>${gbp(x.price)}</b> <small style="color:var(--muted)">+ VAT</small></p>
      ${owned[k] ? pill('Unlocked', 'ok') : `<button class="btn sm" style="margin-top:8px" data-act="ps-pack" data-pack="${k}">Buy the pack</button>`}</div>`).join('')}</div>`;
}

// One order, Stripe-style: status, timeline, lines, receipt, finish payment.
async function orderPage(id){
  const o = await api.order(id);
  if (!o) return head('Order not found') + `<div class="card empty">We can’t find order ${esc(id)}. <a href="#/shop/orders">Back to your orders</a></div>`;
  if (o.status === 'cancelled') return head(o.id) + `<div class="card empty">This order was cancelled. <a href="#/shop/orders">Back to your orders</a></div>`;
  const unpaid = o.status === 'awaiting-payment', tot = (o.lines || []).reduce((a, l) => a + l.qty * l.unit, 0), gb = o.kind === 'groupbuy';
  const steps = [
    [gb ? 'Invoiced' : 'Order placed', date(o.placedAt), 1],
    ['Paid', o.paidAt ? date(o.paidAt) : unpaid ? 'Not paid yet' : '', !unpaid],
    [gb ? 'Sent to print' : 'Posted', o.sentAt ? date(o.sentAt) : gb ? 'Your kit goes to print as soon as payment arrives' : 'We post as soon as payment arrives', o.status === 'sent']
  ];
  return `<p style="margin:0 0 6px"><a href="#/shop/orders">← Orders & receipts</a></p>
  <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><h1 style="margin:0">${esc(o.id)}</h1>${pill(unpaid ? 'Not paid' : o.status === 'sent' ? 'Sent' : 'Paid', unpaid ? 'red' : 'ok')}</div>
  <p class="lead">${gbp(tot)} · placed ${date(o.placedAt)}</p>
  <div class="grid" style="grid-template-columns:1fr 320px;align-items:start">
    <div class="card"><h2>Items</h2><table><tr><th>Item</th><th>Qty</th><th>Price</th><th>Amount</th></tr>
      ${(o.lines || []).map(l => `<tr><td>${esc(l.n)}</td><td>${l.qty}</td><td>${gbp(l.unit)}</td><td>${gbp(l.qty * l.unit)}</td></tr>`).join('')}
      <tr><td colspan="3"><b>Total</b></td><td><b>${gbp(tot)}</b></td></tr></table>
      ${o.delivery ? `<p class="lead" style="margin:14px 0 0"><b>Deliver to:</b> ${esc(o.delivery)}</p>` : ''}
      ${gb ? `<p class="lead" style="margin:10px 0 0">Group buying invoice ${esc(o.invoiceNo || '')}: the final price for this order round, reached by all clubs ordering together.</p>` : ''}</div>
    <div><div class="card" style="margin-bottom:16px"><h2>Payment</h2>
      ${unpaid ? `<button class="btn" style="width:100%;justify-content:center" data-act="pay" data-order="${esc(o.id)}">Finish payment: ${gbp(tot)}</button>
        <p class="lead" style="font-size:13px;margin:10px 0 0">Card, Apple Pay, Google Pay or Pay by bank. This order isn’t confirmed until it’s paid.</p>${canCancel(o) ? `<button class="btn ghost" style="width:100%;justify-content:center;margin-top:10px" data-act="cancel-order" data-order="${esc(o.id)}">Cancel this order</button>` : ''}`
      : `<p class="lead" style="margin:0 0 10px">Paid. Thank you.</p>
      <button class="btn ghost" style="width:100%;justify-content:center" data-act="invoice" data-order="${esc(o.id)}">Receipt (PDF)</button>
      <button class="btn ghost" style="width:100%;justify-content:center;margin-top:10px" data-act="email-invoice" data-order="${esc(o.id)}">Email it to me</button>`}</div>
    <div class="card"><h2>Timeline</h2><ul class="timeline">${steps.map(s => `<li class="${s[2] ? 'done' : ''}"><div><b>${s[0]}</b><small>${esc(s[1])}</small></div></li>`).join('')}</ul></div></div></div>`;
}
