import api from '../data.js';
import { esc, date, dot, pill, tabs, head, ic } from '../ui.js';
if (!document.querySelector('link[data-comp-css]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/competitions.css'; l.dataset.compCss = '1'; document.head.appendChild(l); }

const SUB = [['', 'Coming up'], ['places', 'My places'], ['music', 'Floor music'], ['results', 'Results & league tables']];

// The four stages a club goes through for every competition
const STAGES = [
  ['Coming up', 'See every NGL competition for your pathways', '#/competitions'],
  ['Reserve places, free', 'Tell us how many gymnasts. Nothing to pay', '#/competitions'],
  ['Buy now', 'Reserved? Buy now on JustGo Events. Everyone else can buy from 3 months before', '#/competitions/places'],
  ['Upload floor music', 'One MP3 per gymnast once the start lists are out', '#/competitions/music']
];
const stages = () => `<div class="comp-stages">${STAGES.map((s, i) => `<a class="card comp-stage" href="${s[2]}"><span class="comp-num">${i + 1}</span><div><b>${s[0]}</b><small>${s[1]}</small></div></a>`).join('')}</div>`;

// Where a club is with one competition, and what it can do next.
// Buying places (Dave, 27 Nov 2026): a club that reserved can buy as soon as NGL saves the competition's JustGo Events link
// ("Open now", Buy now). From 3 months before the competition it goes on GENERAL SALE automatically: every club can buy,
// and reserved places not bought by then are at risk. NGL Admin's Booking setting: 'closed' = nobody can buy (overrides the date);
// 'reserved' (the default once a link is saved) = reserved clubs now, everyone from 3 months before; 'open' = everyone now.
const hasLink = c => /^(https:\/\/|demo:)/.test(c.justgoUrl || '');
const isoDay = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const generalSaleFrom = c => { const d = new Date(String(c.date) + 'T12:00'); d.setMonth(d.getMonth() - 3); return isoDay(d); };
export const stageOf = c => { const b = c.booking || (hasLink(c) ? 'reserved' : 'closed');
  return b === 'reserved' && hasLink(c) && isoDay(new Date()) >= generalSaleFrom(c) ? 'open' : b; };
// Clubs that reserved can always buy theirs; on general sale other clubs can buy only while places are left (full = waiting list)
export const canBuy = c => !c.bought && hasLink(c) && ((c.reserved > 0 && !c.waiting && stageOf(c) !== 'closed') || (stageOf(c) === 'open' && placesLeft(c) !== 0));
// Places left (when NGL has set a maximum): maxPlaces minus places reserved by all clubs
export const placesLeft = c => typeof c.maxPlaces === 'number' && c.maxPlaces > 0 ? Math.max(0, c.maxPlaces - (c.taken || 0)) : null;
const waitBtn = c => `<button class="btn sm ghost" data-act="reserve" data-wait="1" data-comp="${esc(c.id)}">Join waiting list</button>`;
const buyBtn = c => `<button class="btn sm" data-act="book" data-comp="${esc(c.id)}">Buy now ↗</button>`;
// The competition as a whole: places left / Fully reserved, and whether it's on general sale
export function compState(c){
  const left = placesLeft(c), sale = stageOf(c) === 'open' ? 'On general sale' : hasLink(c) && stageOf(c) !== 'closed' ? 'General sale from ' + date(generalSaleFrom(c)) : '';
  const p = left === 0 ? pill('Fully reserved', 'red') : left == null ? pill('Places available', 'ok') : pill(left + ' of ' + c.maxPlaces + ' places left', left <= 10 ? 'warn' : 'ok');
  return p + (sale ? `<small class="comp-sale">${sale}</small>` : '');
}
// This club: booked / reserved / waiting, and what it can do next
export function bookingState(c){
  const mine = c.reserved > 0 && !c.waiting, left = placesLeft(c);
  if (c.booked > 0 || c.bought) return {pill: pill('Booked' + (c.booked ? ' · ' + c.booked + ' place' + (c.booked === 1 ? '' : 's') : ''), 'ok'), act: `<a class="btn sm ghost" href="#/competitions/music">Floor music</a>`};
  if (canBuy(c)) return {pill: pill(mine ? c.reserved + ' reserved · open now' : 'Open now', 'ok'), act: buyBtn(c), open: true};
  if (mine) return {pill: pill(c.reserved + ' reserved · buy link coming soon', ''), act: ''};
  if (c.waiting) return {pill: pill('On the waiting list', 'warn'), act: ''};
  if (left === 0) return {pill: '', act: waitBtn(c)};
  return {pill: '', act: `<button class="btn sm" data-act="reserve" data-comp="${esc(c.id)}">Reserve places, free</button>`};
}
// One row: the competition as a whole (total, reserved, available) and this club (reserved, booked, still to book)
function numbersRow(c){
  const max = typeof c.maxPlaces === 'number' && c.maxPlaces > 0 ? c.maxPlaces : null, taken = c.taken || 0, left = placesLeft(c);
  const mine = c.reserved > 0 && !c.waiting ? c.reserved : 0, booked = c.booked || 0, toBook = Math.max(0, mine - booked);
  const sale = stageOf(c) === 'open' ? 'On general sale' : hasLink(c) && stageOf(c) !== 'closed' ? 'General sale from ' + date(generalSaleFrom(c)) : '';
  const avail = c.waiting ? `${pill('On waiting list', 'warn')}`
    : left === 0 ? `<b class="num red">0</b> <button class="btn sm ghost" data-act="reserve" data-wait="1" data-comp="${esc(c.id)}">Join waiting list</button>`
    : `<b class="num">${left == null ? '–' : left}</b>${mine || c.bought ? '' : ` <button class="btn sm" data-act="reserve" data-comp="${esc(c.id)}">Reserve</button>`}`;
  const buy = toBook > 0 && canBuy(c) ? ` <button class="btn sm" data-act="book" data-comp="${esc(c.id)}">Buy now ↗</button>`
    : toBook > 0 && !hasLink(c) ? '<small class="comp-sale">buy link coming soon</small>' : '';
  const generalBuy = !mine && !booked && left !== 0 && canBuy(c) ? ` <button class="btn sm" data-act="book" data-comp="${esc(c.id)}">Buy now ↗</button>` : '';
  return `<tr><td><b>${date(c.date)}</b></td><td>${dot(c.path)} <b>${esc(c.name)}</b><br><small style="color:var(--muted)">${esc(c.where)} · ${esc(c.who)}</small>${sale ? `<small class="comp-sale">${sale}</small>` : ''}</td>
    <td class="n"><b class="num">${max == null ? '–' : max}</b></td><td class="n"><b class="num">${taken}</b></td><td class="n">${avail}</td>
    <td class="n you"><b class="num">${mine || '–'}</b></td><td class="n you"><b class="num ${booked ? 'ok' : ''}">${booked || '–'}</b></td>
    <td class="n you">${mine ? `<b class="num ${toBook ? 'red' : 'ok'}">${toBook}</b>${buy}` : generalBuy || '–'}</td></tr>`;
}
// Top of the page: every competition this club reserved, with Buy now where it's open
function reservedPanel(comps){
  const mine = comps.filter(c => c.reserved > 0 && !c.waiting);
  if (!mine.length) return '';
  return `<div class="card comp-mine"><h2>Your reserved competitions</h2><p class="lead" style="margin:0 0 8px">Buy your reserved places on JustGo Events: <b>Buy now</b> takes you straight to the competition. Three months before each competition it goes on general sale to every club, so buy before then to keep your places.</p>
    ${mine.map(c => { const st = bookingState(c); return `<div class="row"><div class="grow"><b>${dot(c.path)} ${esc(c.name)}</b><small>${date(c.date)} · ${esc(c.who)} · ${c.reserved} places${c.bought ? '' : stageOf(c) === 'open' ? ' · on general sale now: buy to keep your places' : ' · buy before general sale on ' + date(generalSaleFrom(c))}</small></div>${st.pill}${st.act}</div>`; }).join('')}</div>`;
}
// Results & league tables live inside the hub (no longer on the public website): each page fills the screen in an iframe
const RQ = (q => (q.get('db') === 'test' ? '&db=test' : '') + (q.has('demo') ? '&demo' : ''))(new URLSearchParams(location.search));   // tests and sample data carry through to the results pages
const RESULTS = [
  ['2027', '2027 season', 'Road to the Finals, National League Table and Competition Results', 'results/2027.html?family=1' + RQ],
  ['2026', '2026 results', 'Every 2026 competition and the 2026 National League Table', 'results/2026.html?family=1' + RQ],
  ['training', 'Training League', '12 challenges filmed in training · NGL Profile Cards', 'training-league/?view=table&embed=1']
];
export default async function competitions([sub = '', which = '']){
  const comps = await api.competitions();
  let body;
  if (sub === 'places') {
    const mine = comps.filter(c => c.reserved || c.waiting);
    body = !mine.length ? `<div class="card empty">No places reserved yet. <a href="#/competitions">See all competitions</a></div>` :
    `<p class="lead">Reserving is free and holds your places. As soon as a competition is open, a <b>Buy now</b> button appears here and takes you straight to it on JustGo Events. From 3 months before each competition it goes on general sale to every club, so buy your reserved places before then.</p>
    <div class="card"><table><tr><th>Competition</th><th>Date</th><th>Places</th><th>Booking</th><th>Book by</th><th></th></tr>
    ${mine.map(c => { const st = bookingState(c); return `<tr><td>${dot(c.path)} <b>${esc(c.name)}</b><br><small style="color:var(--muted)">${esc(c.where)} · ${esc(c.who)}${c.ref ? ' · ref ' + esc(c.ref) : ''}</small></td><td>${date(c.date)}</td>
      <td>${c.waiting ? pill('Waiting list', 'warn') : c.reserved}</td><td>${st.pill}</td><td>${c.buyBy && !c.bought ? date(c.buyBy) : '–'}</td>
      <td style="white-space:nowrap">${st.open ? st.act + ' ' : ''}<button class="btn sm ghost" data-act="ics" data-comp="${c.id}">Add to calendar</button>${c.ref && !c.waiting && !c.bought ? ` <button class="btn sm ghost" data-act="change-res" data-comp="${c.id}">Change</button>` : ''}</td></tr>`; }).join('')}</table></div>
    <div class="btn-row"><button class="btn ghost" data-act="ics" data-comp="all">Add all to my calendar</button></div>`;
  } else if (sub === 'music') {
    const music = await api.music();
    body = !music.length ? `<div class="card empty">Nothing to upload yet. Once your places are bought on JustGo and the start lists are out, every gymnast who needs floor music appears here.</div>` :
    `<p class="lead">MP3 only, up to 15MB, no voice-over or lyrics. We play it in the floor running order on the day. Uploading again replaces the old file.</p>` +
    music.map(m => { const done = m.gymnasts.filter(g => g.file).length;
      return `<div class="card" style="margin-bottom:16px"><div class="row" style="border:0;padding-top:0"><div class="grow"><h2 style="margin:0">${esc(m.ev.title)}</h2><small>${date(m.ev.date)} · upload by ${date(m.ev.deadline)}</small></div>${pill(done + ' of ' + m.gymnasts.length + ' uploaded', done === m.gymnasts.length ? 'ok' : 'red')}</div>
      ${m.gymnasts.map(g => `<div class="row"><div class="grow"><b>${esc(g.n)}</b><small>Level ${esc(g.level)} · ${g.file ? '✓ ' + esc(g.file) : 'Music needed'}</small>
        ${g.url ? `<audio controls preload="none" src="${esc(g.url)}" style="height:32px;margin-top:6px;max-width:100%"></audio>` : ''}<div class="upbar" id="up-${esc(m.ev.id)}-${esc(g.id)}" hidden><i></i></div></div>
        <label class="btn sm ${g.file ? 'ghost' : ''}" style="cursor:pointer">${g.file ? 'Replace' : 'Upload MP3'}<input type="file" accept="audio/mpeg,.mp3" hidden data-music="${esc(m.ev.id)}" data-gym="${esc(g.id)}"></label></div>`).join('')}</div>`; }).join('');
  } else if (sub === 'results') {
    const r = RESULTS.find(x => x[0] === which) || RESULTS[0];
    body = `<div class="chips" style="margin-bottom:12px">${RESULTS.map(x => `<a class="chip ${x === r ? 'on' : ''}" style="text-decoration:none" href="#/competitions/results/${x[0]}">${x[1]}</a>`).join('')}</div>
    <p class="lead" style="margin:0 0 10px">${r[2]}. Parents see the same in the NGL app with your <a href="#/club">General League family code</a>.</p>
    <div class="card" style="padding:0;overflow:hidden"><iframe title="${r[1]}" src="${r[3]}" style="width:100%;height:calc(100vh - 230px);min-height:620px;border:0;display:block"></iframe></div>`;
  } else {
    body = stages() + `<h2 style="margin:18px 0 8px">All competitions</h2>
    <div class="card comp-wrap"><table class="comp-all">
      <thead><tr><th rowspan="2">Date</th><th rowspan="2">Competition</th><th colspan="3" class="grp">The competition</th><th colspan="3" class="grp you">Your club</th></tr>
      <tr><th class="n">Total places</th><th class="n">Reserved</th><th class="n">Available to reserve</th><th class="n you">Reserved</th><th class="n you">Booked</th><th class="n you">Still to book</th></tr></thead><tbody>
      ${comps.map(numbersRow).join('')}</tbody></table></div>
    <p class="lead" style="margin-top:14px">Reserving is free. Booked = bought on JustGo Events (updated when NGL syncs the sales). Not sure which competition? <a href="#/help/level">Which level should my gymnast enter?</a></p>`;
  }
  return head('Competitions', 'See what’s coming up, reserve places for free, buy them when they’re open, then upload floor music.') + tabs(SUB, sub, '#/competitions') + body;
}
