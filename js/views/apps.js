// Apps Store: every NGL app in one place. Top half: what goes on the club's and coaches' phones (this Club Hub and the
// Training League app). Bottom half: what the club sends its parents (the Family Hub, one code per unlocked programme,
// with a link, a QR poster and a ready-to-send message). The pathway Families tabs and My club point here.
import { appLink } from '../config.js';
import { familyCodes } from './club.js';
import { bookName } from '../gate.js';
import { INSIDE } from '../family/home.js';
import { esc, head, svg } from '../ui.js';

const GUIDE = 'https://davidcbrooke.github.io/GYMNASTICS-RESULTS/ngl-training-league-coach-guide.pdf';
export const trainingLink = () => appLink('training-league/');

const btn = (label, attrs, kind = 'ghost') => `<button class="btn sm ${kind}" ${attrs}>${label}</button>`;
const copy = (v, done, label = 'Copy link') => btn(label, `data-act="copy-text" data-v="${esc(v)}" data-done="${esc(done)}"`);
const qr = (link, title, note) => btn('QR code', `data-act="fam-qr" data-link="${esc(link)}" data-title="${esc(title)}" data-note="${esc(note)}"`);

const STEPS = `<details class="apps-how"><summary>How to put it on a phone</summary>
  <p><b>iPhone:</b> open the link in Safari, tap Share, then <b>Add to Home Screen</b>.</p>
  <p><b>Android:</b> open the link in Chrome, tap the ⋮ menu, then <b>Install app</b> (or <b>Add to Home screen</b>).</p>
  <p>Or scan the QR code with the phone’s camera, then do the same.</p></details>`;

function appCard(icon, name, who, text, buttons){
  return `<div class="card apps-card"><div class="apps-top"><img src="img/icon-192.png" alt="" width="52" height="52">${icon ? `<span class="apps-badge">${svg(icon)}</span>` : ''}
    <div><h3>${esc(name)}</h3><small>${esc(who)}</small></div></div><p class="lead" style="font-size:14px">${text}</p>
    <div class="btn-row">${buttons}</div>${STEPS}</div>`;
}

function message(club, p, code, link){
  return `Hi everyone,\n\n${club} uses the NGL app for ${p.n}. ${INSIDE[p.k] || ''}\n\nOpen this link on your phone and add it to your home screen: ${link}\n\nAlready have the NGL app? Tap Parent and enter our club code: ${code}\n\nThanks,\n${club}`;
}

// The General League code: every club has one, and families can't see results or the league table without it, so it comes first
function generalCard(club, p, code){
  const link = appLink('?code=' + encodeURIComponent(code)), msg = `Hi everyone,\n\n${club} is part of the National Gymnastics League. In the free NGL app you can see your gymnast’s results, the National League Table, the Road to the National Finals and the Training League, and fill in their Skills Book.\n\nOpen this link on your phone and add it to your home screen: ${link}\n\nAlready have the NGL app? Tap Parent and enter our club code: ${code}\n\nResults can only be seen with our club code, so please keep it within the club.\n\nThanks,\n${club}`;
  return `<div class="card" id="appsGeneral" style="border-top:5px solid ${p.c};margin-bottom:16px"><h3 style="margin:0">Results and league tables for your parents</h3>
    <p class="lead" style="font-size:14px;margin:6px 0 12px">Parents need your club code to see results, the National League Table and their gymnast’s Skills Book in the NGL app. Send this to all your parents.</p>
    <p style="margin:0 0 12px"><small style="display:block;color:var(--muted)">Your General League code</small><b style="font:900 32px var(--cond);color:var(--navy,#28225c);letter-spacing:.03em">${esc(code)}</b></p>
    <label class="field"><span>Message to send</span><textarea id="appsMsg" rows="9" readonly>${esc(msg)}</textarea></label>
    <div class="btn-row">${btn('Copy message', `data-act="copy-text" data-v="${esc(msg)}" data-done="Message copied. Paste it into WhatsApp or an email."`, '')}${copy(link, 'Family link copied')}${btn('QR poster', `data-act="fam-qr" data-code="${esc(code)}" data-n="${esc(p.n)}"`)}</div></div>`;
}

export default async function apps(){
  const {c, lic, codes, shut} = await familyCodes();
  const gen = codes.find(p => p.k === 'general'), rest = codes.filter(p => p !== gen);
  const club = c.name || 'Our club', hub = appLink('?club'), tl = trainingLink();
  return head('Apps Store', 'Every NGL app in one place: what to put on your coaches’ phones, and what to send your parents.') +
  `<style>.apps-card h3{margin:0}.apps-top{display:flex;gap:12px;align-items:center;margin-bottom:8px;position:relative}.apps-top img{border-radius:12px;flex:none}
    .apps-badge{position:absolute;left:34px;top:34px;width:24px;height:24px;border-radius:50%;background:var(--gen);color:#fff;display:grid;place-items:center;border:2px solid #fff}.apps-badge svg{width:14px;height:14px}
    .apps-top small{color:var(--muted)}.apps-how{margin-top:12px;font-size:14px}.apps-how summary{cursor:pointer;font-weight:700;color:var(--navy,#28225c)}.apps-how p{margin:6px 0}
    .apps-fam .row{flex-wrap:wrap}.apps-fam .row .btn-row{margin:0}</style>
  <h2 style="margin-top:8px">For your club and coaches</h2>
  <div class="grid g2">
    ${appCard('', 'NGL Club Hub', 'This app · for club staff', 'Competitions, programmes, results, orders and judging. Everyone at your club logs in with your club login.',
      copy(hub, 'Club Hub link copied') + qr(hub, 'NGL Club Hub', 'Scan to open the NGL Club Hub, then log in with your club login.'))}
    ${appCard('bolt', 'Training League', 'For your coaches · no login', 'Coaches pick a challenge, film it in training and send it to NGL in one tap. NGL checks every video and the result goes into the live league table.',
      `<a class="btn sm" href="${esc(tl)}" target="_blank" rel="noopener">Open</a>` + copy(tl, 'Training League link copied') + qr(tl, 'NGL Training League', 'Scan to open the Training League app. No login needed.') + `<a class="btn sm ghost" href="${GUIDE}" target="_blank" rel="noopener">Coach guide</a>`)}
  </div>
  <h2 style="margin-top:24px">For your parents</h2>
  ${gen ? generalCard(club, gen, lic.general.code) : ''}
  <div class="card apps-fam"><p class="lead" style="font-size:14px;margin-top:0">Parents use one app, the <b>NGL Family Hub</b>, with no login. Your other programmes each have their own code: send them the link, put the QR poster up, or copy the message into your parents’ WhatsApp group or email.</p>
    ${gen ? '' : '<p class="lead">Your General League code is being made. Refresh in a moment.</p>'}
    ${rest.map(p => { const code = lic[p.k].code, link = appLink('?code=' + encodeURIComponent(code));
      return `<div class="row"><span class="dot" style="background:${p.c}"></span><div class="grow"><b>${esc(p.n)} · ${esc(code)}</b><small>${esc(INSIDE[p.k] || '')}</small></div>
        <div class="btn-row">${copy(link, 'Family link copied')}${btn('QR poster', `data-act="fam-qr" data-code="${esc(code)}" data-n="${esc(p.n)}"`)}${copy(message(club, p, code, link), 'Message copied. Paste it into WhatsApp or an email.', 'Copy message')}</div></div>`; }).join('')}
    ${shut.map(p => `<div class="row" data-gate="${p.k}"><span class="dot" style="background:${p.c}"></span><div class="grow"><b>🔒 ${esc(p.n)}</b><small>Opens with your first paid order of ${esc(bookName(p.k))}</small></div><a class="btn sm ghost" href="#/shop">Buy books</a></div>`).join('')}
  </div>`;
}
