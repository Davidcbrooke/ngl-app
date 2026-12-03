// NGL Admin · Mail-outs: every email from Brevo on one calendar: what, when, to whom and from whom.
// Data: mailouts/summary, written by tools/mailouts.py in the workspace (uploaded by the JustGo sync at 07:10, 13:10, 19:10):
//   items [{src, id, status sent|scheduled|sending|draft|planned, when, name, subject, from, to, count, opens, clicks, note, never, brand}],
//   automations [{name, trigger, from, to, status}], errors [], at.
import { MODE } from '../data.js';
import { fb } from '../firebase.js';
import { esc, modal } from '../ui.js';

const S = {items: [], autos: [], at: null, errors: []};
const ST = {
  sent: ['Sent', '#1f8a4c'], sending: ['Sending', '#1f8a4c'], scheduled: ['Scheduled in Brevo', '#0073b3'],
  planned: ['Booking Rhythm will send', '#e8822f'], draft: ['Draft (not sent)', '#8a87a6']};
const st = x => ST[x.status] || [x.status, '#8a87a6'];
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const time = w => (w || '').slice(11, 16);
const longDay = s => new Date(s.slice(0, 10) + 'T12:00').toLocaleDateString('en-GB', {weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'});
function ago(iso){ const m = Math.round((Date.now() - new Date(iso)) / 60000);
  if (m < 60) return m + ' min ago'; const h = Math.round(m / 60); if (h < 36) return h + ' hours ago'; return Math.round(h / 24) + ' days ago'; }

// ---------- data ----------
function demoData(){
  const d = n => { const x = new Date(); x.setDate(x.getDate() + n); return ymd(x); };
  const F = 'National Gymnastics League <admin@nationalgymnasticsleague.co.uk>';
  return {at: new Date(Date.now() - 3 * 3600e3).toISOString(), errors: [], automations: [{name: 'Welcome to the NGL Club Hub', trigger: 'A club registers on the Club Hub', from: F, to: 'Each new Club Hub club', status: 'active'}],
    items: [
      {id: 1, status: 'sent', when: d(-6) + 'T11:38', name: 'NGL 2027 season', subject: 'What a Finals. Now for 2027.', from: F, to: 'NGL Club Hub: registered clubs', count: 32, opens: 21, clicks: 9, brand: 'NGL'},
      {id: 2, status: 'sent', when: d(-2) + 'T15:56', name: 'Spring term Saturday classes', subject: 'Spring Term Saturday classes', from: 'SAADI Gymnastics <reception@saadigymnastics.co.uk>', to: 'SAADI Spring 2027 Saturday Rec', count: 34, opens: 30, clicks: 4, brand: 'SAADI'},
      {id: 3, status: 'draft', when: d(-1) + 'T19:53', name: 'Club Hub live - email to registered clubs', subject: 'The new NGL Club Hub is live', from: F, to: 'NGL Club Hub: registered clubs', count: 32, note: 'Do not send', never: true, brand: 'NGL'},
      {id: 'p1', status: 'planned', when: d(0) + ' 09:00', name: 'Club email (Booking Rhythm)', subject: 'Unbooked reserved places now released', from: F, to: 'Club Hub clubs (minus clubs already booked)', count: 34, brand: 'NGL'},
      {id: 'p2', status: 'planned', when: d(5) + ' 10:00', name: 'Lead email (Booking Rhythm)', subject: 'Competition invite to BG clubs not yet on the Club Hub', from: F, to: 'BG clubs not on the Club Hub (list 3)', count: 50, brand: 'NGL'},
      {id: 'p3', status: 'scheduled', when: d(9) + 'T08:00', name: 'Judges 2027', subject: 'NGL judging 2027: book your competitions', from: F, to: 'NGL Judges', count: 12, brand: 'NGL'}]};
}
async function liveData(){
  const {fs, D} = await fb();
  const s = await fs.getDoc(fs.doc(D, 'mailouts', 'summary'));
  return s.exists() ? s.data() : {items: [], automations: [], errors: [], at: null};
}

// ---------- pieces ----------
function chip(x){
  const [, c] = st(x);
  return `<button class="mo-chip${x.never ? ' never' : ''}" style="--c:${c}" data-act="mo-open" data-id="${esc(x.id)}" title="${esc(x.subject || x.name)}">
    ${time(x.when) ? `<i>${esc(time(x.when))}</i>` : ''}${x.brand === 'SAADI' ? '<em>SAADI</em>' : ''}${esc(x.name || x.subject)}</button>`;
}
function row(x){
  const [l, c] = st(x);
  return `<button class="mo-row${x.never ? ' never' : ''}" style="--c:${c}" data-act="mo-open" data-id="${esc(x.id)}">
    <span class="mo-when"><b>${esc(longDay(x.when))}</b>${time(x.when) ? esc(time(x.when)) : ''}</span>
    <span class="mo-what"><b>${x.brand === 'SAADI' ? '<em>SAADI</em> ' : ''}${esc(x.subject || x.name)}</b><small>${esc(x.name)}</small></span>
    <span class="mo-to"><b>${esc(x.to || '')}</b><small>${x.count ? x.count + (x.status === 'sent' ? ' sent' : ' contacts') : ''}${x.status === 'sent' && x.count ? ` · ${Math.round(100 * (x.opens || 0) / x.count)}% opened` : ''}</small></span>
    <span class="mo-st">${esc(l)}${x.note ? `<small>${esc(x.note)}</small>` : ''}</span></button>`;
}
function calendar(y, m){
  const first = new Date(y, m, 1), start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
  const today = ymd(new Date()), by = {};
  S.items.forEach(x => { const k = (x.when || '').slice(0, 10); (by[k] = by[k] || []).push(x); });
  let cells = '';
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i); const k = ymd(d);
    if (i === 35 && d.getMonth() !== m) break;
    cells += `<div class="mo-day${d.getMonth() !== m ? ' out' : ''}${k === today ? ' today' : ''}"><span class="mo-n">${d.getDate()}</span>${(by[k] || []).map(chip).join('')}</div>`;
  }
  return `<div class="mo-cal"><div class="mo-dow">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<span>${d}</span>`).join('')}</div><div class="mo-grid">${cells}</div></div>`;
}

// ---------- screen ----------
export default async function mailouts(me, parts = []){
  let data;
  try { data = MODE === 'demo' ? demoData() : await liveData(); }
  catch (e) { console.error(e); return `<div class="card empty">${e.code === 'permission-denied' ? 'You need Mail-outs access to see this. Ask Dave to tick it in NGL Admin → Team.' : 'Couldn’t load the mail-outs.'}</div>`; }
  S.items = (data.items || []).filter(x => x.when); S.autos = data.automations || []; S.at = data.at; S.errors = data.errors || [];
  const now = new Date(), m0 = /^\d{4}-\d{2}$/.test(parts[0] || '') ? parts[0] : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [y, m] = m0.split('-').map(Number), mk = (yy, mm) => { const d = new Date(yy, mm - 1, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
  const title = new Date(y, m - 1, 1).toLocaleDateString('en-GB', {month: 'long', year: 'numeric'});
  const today = ymd(now), week = ymd(new Date(Date.now() + 14 * 864e5));
  const next = S.items.filter(x => x.status !== 'sent' && x.status !== 'draft' && x.when.slice(0, 10) >= today && x.when.slice(0, 10) <= week);
  const month = S.items.filter(x => x.when.slice(0, 7) === m0);
  const drafts = S.items.filter(x => x.status === 'draft');
  const sentToday = S.items.filter(x => x.status === 'sent' && x.when.slice(0, 10) === today);
  return `<div class="mo-root">
  <div class="mo-top">
    <div class="mo-legend">${Object.entries(ST).filter(([k]) => k !== 'sending').map(([, [l, c]]) => `<span style="--c:${c}">${esc(l)}</span>`).join('')}<span class="never">Never send</span></div>
    <small>${S.at ? `Updated from Brevo ${esc(ago(S.at))}` : 'Not updated from Brevo yet'} · updates with the JustGo sync (07:10, 13:10, 19:10)</small>
  </div>
  ${S.errors.length ? `<div class="card mo-err"><b>Some of it couldn’t be read:</b> ${S.errors.map(esc).join(' · ')}</div>` : ''}
  ${sentToday.length ? `<div class="card mo-today"><b>Already sent today:</b> ${sentToday.map(x => esc(x.subject || x.name)).join(' · ')}<small>No more club emails today.</small></div>` : ''}
  <div class="mo-head"><a class="btn sm ghost" href="#/admin/mailouts/${mk(y, m - 1)}">←</a><h2>${esc(title)}</h2><a class="btn sm ghost" href="#/admin/mailouts/${mk(y, m + 1)}">→</a>
    ${m0 !== today.slice(0, 7) ? `<a class="btn sm ghost" href="#/admin/mailouts">This month</a>` : ''}<span class="grow"></span><small>${month.length} email${month.length === 1 ? '' : 's'} this month</small></div>
  ${calendar(y, m - 1)}
  <h3 class="mo-sec">Next 14 days</h3>
  <div class="card mo-list">${next.length ? next.map(row).join('') : '<div class="empty">Nothing planned or scheduled in the next 14 days.</div>'}</div>
  ${drafts.length ? `<h3 class="mo-sec">Drafts in Brevo</h3><div class="card mo-list">${drafts.map(row).join('')}</div>` : ''}
  <h3 class="mo-sec">Always on</h3>
  <div class="card mo-list">${S.autos.map(a => `<div class="mo-row auto"><span class="mo-when"><b>Automatic</b>${esc(a.status)}</span><span class="mo-what"><b>${esc(a.name)}</b><small>${esc(a.trigger)}</small></span><span class="mo-to"><b>${esc(a.to)}</b><small>${esc(a.from)}</small></span><span class="mo-st">Brevo automation</span></div>`).join('') || '<div class="empty">None.</div>'}</div>
  <h3 class="mo-sec">${esc(title)}: every email</h3>
  <div class="card mo-list">${month.length ? month.map(row).join('') : '<div class="empty">No emails this month.</div>'}</div>
</div>`;
}

export const MO = {
  'mo-open'(b){
    const x = S.items.find(i => String(i.id) === b.dataset.id); if (!x) return;
    const [l, c] = st(x);
    modal(`<h2 style="margin-top:0">${esc(x.subject || x.name)}</h2>
      <p><span class="mo-badge" style="--c:${c}">${esc(l)}</span>${x.never ? ' <span class="mo-badge never">Never send</span>' : ''}${x.brand === 'SAADI' ? ' <span class="mo-badge" style="--c:#28225c">SAADI</span>' : ''}</p>
      <table class="mo-det">
        <tr><th>When</th><td>${esc(longDay(x.when))}${time(x.when) ? ' at ' + esc(time(x.when)) : ''}${x.status === 'planned' ? ' (about: the Booking Rhythm runs late morning)' : ''}${x.status === 'draft' ? ' (last edited)' : ''}</td></tr>
        <tr><th>Name</th><td>${esc(x.name)}</td></tr>
        <tr><th>To</th><td>${esc(x.to)}${x.count ? ` · <b>${x.count}</b>` : ''}</td></tr>
        <tr><th>From</th><td>${esc(x.from)}</td></tr>
        ${x.status === 'sent' && x.count && x.src === 'brevo' ? `<tr><th>Results</th><td>${x.opens || 0} opened (${Math.round(100 * (x.opens || 0) / x.count)}%) · ${x.clicks || 0} clicked</td></tr>` : ''}
        ${x.note ? `<tr><th>Note</th><td>${esc(x.note)}</td></tr>` : ''}
      </table>
      ${x.src === 'brevo' ? `<p><a class="btn sm" href="https://app.brevo.com/camp/listing#${x.status === 'sent' ? 'sent' : 'draft'}" target="_blank" rel="noopener">Open Brevo ↗</a></p>` : ''}
      ${x.src === 'plan' ? '<p style="font-size:14px;color:var(--muted)">Planned by the Booking Rhythm from today’s sales and waiting lists, so the date and numbers can change.</p>' : ''}`);
  }
};
