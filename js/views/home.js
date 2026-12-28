import { openPaths } from '../gate.js';
import { canBuy, generalSaleFrom } from './competitions.js';
import api from '../data.js';
import { esc, gbp, date, ic, pill, path } from '../ui.js';
import { PATHWAYS } from '../config.js';
import { setupStatus } from '../pathways/rec-setup.js';

const CHECK = [
  ['reg', 'Register your club', 'Done: welcome to the NGL', '#/club'],
  ['res', 'Reserve competition places', 'No payment until the JustGo link arrives', '#/competitions'],
  ['rules', 'Read the 2027 rules', 'Rules & resources, one click from the menu', '#/rules'],
  ['music', 'Upload floor music', 'One MP3 per gymnast before each competition', '#/competitions/music'],
  ['lic', 'Choose your programmes', 'Buy books to unlock each programme’s tools', '#/programmes'],
  ['par', 'Share with parents', 'One link, QR poster and message for each programme', '#/apps']
];

export default async function home(_, ctx = {}){
  const [c, lic, comps, orders, music, open] = await Promise.all([api.club(), api.licences(), api.competitions(), api.orders(), api.music(), openPaths()]);
  const unpaid = orders.filter(o => o.status === 'awaiting-payment'), due = unpaid.reduce((a, o) => a + o.total, 0);
  const mine = comps.filter(x => x.reserved), places = mine.reduce((a, x) => a + x.reserved, 0), next = mine[0];
  const musicDue = music.map(m => ({...m, missing: m.gymnasts.filter(g => !g.file).length})).filter(m => m.missing);
  const needMusic = musicDue.reduce((a, m) => a + m.missing, 0), mc = musicDue[0];
  const nextAny = next || comps[0], buy = mine.find(x => canBuy(x));
  const done = Object.assign({reg: 1, res: mine.length ? 1 : 0}, JSON.parse(localStorage.ngl_done || '{}'));
  const n = CHECK.filter(x => done[x[0]]).length;
  const live = PATHWAYS.filter(p => open[p.k]);
  // Recreational set-up: start it, or carry on where the club left off (sample data arrives already set up)
  const rs = open.recreational && !c.none ? setupStatus(c) : null, rsAt = '#/programmes/recreational/teach/setup';
  const attn = [
    rs && !rs.set && rs.draft && [`Recreational set-up: step ${rs.step} of 4`, 'We’ve saved everything so far', rsAt, 'Carry on', 1],
    rs && !rs.set && !rs.draft && (api.mode !== 'demo' || c.rotaJson) && ['Set up Recreational', 'Four short steps: your gym, your term, your classes, then check', rsAt, 'Start', 1],
    rs && rs.set && rs.draft && ['Recreational changes not saved yet', 'Coaches and families still see your old set-up', rsAt, 'Carry on'],
    ctx.needsVerify && ['Confirm your email', 'Brings in any competition places booked before you joined', '#/club', 'Confirm'],
    unpaid.length && [`${unpaid.length} order${unpaid.length > 1 ? 's' : ''} not paid yet`, `${gbp(due)} · finish payment to confirm`, '#/shop/orders', 'Finish payment', 1],
    needMusic && [`${needMusic} gymnast${needMusic === 1 ? '' : 's'} need${needMusic === 1 ? 's' : ''} floor music`, `${esc(mc.ev.title)} · by ${date(mc.ev.deadline, {day:'numeric', month:'short'})}${musicDue.length > 1 ? ' · and ' + (musicDue.length - 1) + ' more' : ''}`, '#/competitions/music', 'Upload'],
    buy && [`Open now: buy your reserved places`, `${esc(buy.name)} · general sale from ${date(generalSaleFrom(buy))}`, '#/competitions', 'Buy now'],
    !mine.length && ['Reserve places for 2027', 'Competitions are filling fast: reserving is free', '#/competitions', 'Reserve']
  ].filter(Boolean);
  return `<h1>Welcome, ${esc(c.name)}</h1><p class="lead">Everything your club does with the NGL, in one place.</p>
  ${localStorage.getItem('ngl-welcome-new-hub') ? '' : `<div class="card new-hub"><div class="grow"><b>Welcome to the new NGL Club Hub</b><span>We've listened to your feedback and made some changes to make it easier to use: one login, one menu, and everything for your club in one place.</span></div><button class="btn sm ghost" data-act="hide-welcome">Got it</button></div>`}
  <div class="grid g4" style="margin-bottom:16px">
    <a class="card stat" href="#/shop/orders"><b>${gbp(due)}</b><span>Not paid yet · ${unpaid.length} order${unpaid.length === 1 ? '' : 's'}</span></a>
    <a class="card stat" href="#/competitions/places"><b>${places}</b><span>Competition places reserved</span></a>
    <a class="card stat" href="#/competitions"><b>${date(nextAny.date, {day:'numeric', month:'short'})}</b><span>${next ? 'Your next' : 'Next'}: ${esc(nextAny.name)}</span></a>
    <a class="card stat" href="#/programmes"><b>${live.length}</b><span>Programmes unlocked</span></a></div>
  <div class="grid g2">
    <div class="card attn"><h2>Needs your attention</h2>${attn.length ? '' : '<p class="empty">All done. Nothing needs you right now.</p>'}${attn.map(a => `<div class="row"><div class="grow"><b>${a[0]}</b><small>${a[1]}</small></div><a class="btn sm ${a[4] ? '' : 'ghost'}" href="${a[2]}">${a[3]}</a></div>`).join('')}</div>
    <div class="card check"><h2>Getting started</h2><div class="prog"><i style="width:${n / CHECK.length * 100}%"></i></div><small style="color:var(--muted)">${n} of ${CHECK.length} done</small>
      ${CHECK.map(x => `<a class="row ${done[x[0]] ? 'done' : ''}" href="${x[3]}" data-tick="${x[0]}"><div class="tick">✓</div><div class="grow"><b>${x[1]}</b><small>${x[2]}</small></div><span style="color:var(--muted)">›</span></a>`).join('')}</div></div>
  <h2 style="margin-top:24px">Your programmes</h2>
  <div class="grid g4">${PATHWAYS.slice(0, 4).map(p => `<a class="card tile" href="#/programmes/${p.k}">${ic('prog', p.c)}<div><b>${p.n}</b><br>${pill(open[p.k] ? 'Unlocked' : 'Buy books to unlock', open[p.k] ? 'ok' : '')}</div></a>`).join('')}</div>`;
}
