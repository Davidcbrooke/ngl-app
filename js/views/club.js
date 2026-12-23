import api, { FREE_PATHS } from '../data.js';
import { PATHWAYS, ADMIN_EMAILS, appLink } from '../config.js';
import { openPaths, bookName } from '../gate.js';
import { esc, date, pill, head } from '../ui.js';

// A family code for each unlocked programme, made the first time My club (or Apps) opens after the books are paid for.
// codes = programmes with a live code; shut = programmes still locked behind their first book order.
export async function familyCodes(){
  const [c, lic, open] = await Promise.all([api.club(), api.licences(), openPaths()]);
  for (const k of FREE_PATHS) if (open[k] && !lic[k].code) { try { const cd = await api.familyCode(k); if (cd) lic[k] = {...lic[k], code: cd}; } catch (e) { console.warn(k + ' family code not made yet', e.code || e); } }
  return {c, lic, open, codes: PATHWAYS.filter(p => open[p.k] && lic[p.k].code), shut: PATHWAYS.filter(p => p.k in open && !open[p.k])};
}

export default async function club(_, ctx = {}){
  const {c, lic, open, codes, shut} = await familyCodes();
  return head('My club', 'Your details, your programmes and the codes you share with parents.') +
  (ctx.needsVerify ? `<div class="card attn" style="margin-bottom:16px"><div class="row" style="border:0"><div class="grow"><b>Confirm your email</b><small>${ADMIN_EMAILS.includes(String(c.email).toLowerCase()) ? 'This opens NGL Admin.' : 'This brings in any competition places your club booked with this email before joining.'} We’ll email ${esc(c.email)} a link: click it, then log out and in again.</small></div><button class="btn sm" data-act="verify">Send link</button></div></div>` : '') +
  `<div class="grid g2"><div class="card"><h2>Your programmes</h2>${PATHWAYS.map(p => { const L = lic[p.k], on = ['live', 'waived'].includes(L.status);
    return `<div class="row"><span class="dot" style="background:${p.c}"></span><div class="grow"><b>${esc(p.n)}</b><small>${esc(L.free ? (open[p.k] ? 'All tools open' : 'Buy books to unlock the tools') : (L.price || L.label))}</small></div>${L.free ? pill(open[p.k] ? 'Unlocked' : '🔒 Locked', open[p.k] ? 'ok' : '') : pill(L.label, on ? 'ok' : '')}</div>`; }).join('')}
    <p class="lead" style="margin:12px 0 0">Your first paid book order opens that programme’s tools. <a href="#/shop">Shop</a></p></div>
  <div><div class="card" style="margin-bottom:16px"><h2>Family codes</h2><p class="lead" style="font-size:14px;margin:0 0 8px">Posters, ready-to-send messages and your coaches’ apps are in the <a href="#/apps">Apps Store</a>.</p>
    ${codes.length || shut.length ? '' : '<p class="lead">Your family codes are being made. Refresh in a moment.</p>'}${codes.map(p => `<div class="row"><span class="dot" style="background:${p.c}"></span><div class="grow"><b>${esc(p.n)} · ${esc(lic[p.k].code)}</b><small>Live</small></div><button class="btn sm ghost" data-act="rec-copy" data-v="${esc(appLink('?code=' + encodeURIComponent(lic[p.k].code)))}">Copy link</button><button class="btn sm ghost" data-act="fam-qr" data-code="${esc(lic[p.k].code)}" data-n="${esc(p.n)}">QR code</button></div>`).join('')}${shut.map(p => `<div class="row" data-gate="${p.k}"><span class="dot" style="background:${p.c}"></span><div class="grow"><b>🔒 ${esc(p.n)}</b><small>Opens with your first paid order of ${esc(bookName(p.k))}</small></div><a class="btn sm ghost" href="#/shop">Buy books</a></div>`).join('')}</div>
  <div class="card"><h2>Club details</h2><div class="row"><div class="grow"><b>${esc(c.name)}</b><small>${c.bgNumber ? 'BG club no. ' + esc(c.bgNumber) + ' · ' : ''}${esc(c.contact)}${c.phone ? ' · ' + esc(c.phone) : ''}</small></div><button class="btn sm ghost" data-act="edit-club">Edit</button></div>
    <div class="row"><div class="grow"><b>Emails from NGL</b><small>${(c.extraEmails || []).length ? 'Go to ' + esc([c.email, ...c.extraEmails].join(', ')) : 'Go to ' + esc(c.email) + ' only. Add a colleague so they get competition and booking emails too.'}</small></div><button class="btn sm ghost" data-act="edit-club">${(c.extraEmails || []).length ? 'Change' : 'Add an email'}</button></div>
    <div class="row"><div class="grow"><b>Login</b><small>${esc(c.email)} · one login for everything</small></div><button class="btn sm ghost" data-act="reset-pw">Email me a reset link</button></div>
    <div class="row"><div class="grow"><b>Log out</b><small>On this device</small></div><button class="btn sm ghost" data-act="signout">Log out</button></div></div></div></div>`;
}
