// NGL Admin · Agents: the NGL agents that run on Dave's Mac (Social Planner, auto-posting, Club Engagement,
// Booking Rhythm, JustGo sync ...): what each does, when it runs, how it went, and what needs a person.
// Data: mailouts/agents, written by tools/agent_hq.py in the workspace (uploaded by the JustGo sync at 07:10, 13:10, 19:10):
//   json = '{updatedAt, agents:[{icon, name, job, when, where, status green|amber|red|grey, detail, needs, next_text, last, next}]}'
import { MODE } from '../data.js';
import { fb } from '../firebase.js';
import { esc } from '../ui.js';

const PILL = {green: ['OK', 'ok'], amber: ['Check', 'warn'], red: ['Needs you', 'bad'], blue: ['Paused', 'info'], grey: ['Waiting', 'plain']};
const when = s => { if (!s) return ''; const d = new Date(s); return isNaN(d) ? String(s)
  : d.toLocaleString('en-GB', {weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}); };

function demoData(){
  const t = new Date().toISOString().slice(0, 16);
  return {updatedAt: t, engage: {date: t.slice(0, 10), follow: [{handle: 'exampleclub', club: 'Example Gymnastics Club'}, {handle: 'samplegym', club: 'Sample Gym'}],
    comment: [{club: 'Example Gymnastics Club', club_handle: 'exampleclub', link: 'https://www.instagram.com/', about: 'Christmas competition results', comment: 'What a lovely way to end the year. Well done to all the girls!'}]},
    agents: [
    {icon: '📅', name: 'Social Planner', job: 'Plans 14 NGL posts a week (pain, prize, problem) with images and reels', when: 'Thursdays 10:00', where: 'Mac', status: 'green', detail: '14 posts ready for next week', last: t},
    {icon: '📣', name: 'Auto-posting', job: 'Posts the checked plan to Instagram and Facebook', when: '09:30 and 19:30', where: 'Mac', status: 'amber', detail: '1 post held', needs: 'A post is held: check the facts in the planner'},
    {icon: '🤝', name: 'Club Engagement', job: 'Daily list of clubs to follow and posts to comment on (a person taps)', when: 'Daily 08:15', where: 'Mac', status: 'green', detail: '20 clubs to follow today'}]};
}
async function liveData(){
  const {fs, D} = await fb();
  const s = await fs.getDoc(fs.doc(D, 'mailouts', 'agents'));
  if (!s.exists()) return {agents: []};
  const d = s.data();
  return typeof d.json === 'string' ? JSON.parse(d.json) : d;
}

function card(a){
  const [l, c] = PILL[a.status] || PILL.grey;
  const rows = [['Job', a.job], ['Runs', a.when], ['Last run', when(a.last)], ['Next', a.next_text || when(a.next)], ['Now', a.detail]].filter(r => r[1]);
  return `<div class="card ag-card"><div class="ag-hd"><span class="ag-ic">${esc(a.icon || '🤖')}</span>
    <span class="grow"><b>${esc(a.name)}</b><small>${esc(a.where || '')}</small></span><span class="ag-pill ${c}">${l}</span></div>
    <table class="ag-tb">${rows.map(([k, v]) => `<tr><th>${k}</th><td>${esc(v)}</td></tr>`).join('')}</table></div>`;
}


// Today's Club Engagement list: a person follows and comments from the NGL Instagram account (never automated)
let COMMENTS = [];
// Done items stay hidden on this device (each club is only ever suggested once, so they never come back)
const DONE_KEY = 'ngl-engage-done';
const done = () => { try { return new Set(JSON.parse(localStorage.getItem(DONE_KEY) || '[]')); } catch (_) { return new Set(); } };
function engage(e){
  if (!e || !((e.follow || []).length || (e.comment || []).length)) return '';
  const d = done();
  COMMENTS = (e.comment || []).filter(x => !d.has('c:' + x.link));
  const follow = (e.follow || []).filter(f => !d.has('f:' + f.handle));
  const ig = h => `https://www.instagram.com/${encodeURIComponent(h)}/`;
  return `<div class="card ag-eng" id="engage"><h3>Today’s club engagement</h3>
    <p class="ag-warn">Check you’re on <b>@national_gymnastics_league</b> in Instagram before you tap (hold your profile picture to switch accounts). Follow a few at a time, not all at once.</p>
    ${e.note ? `<p class="ag-none">${esc(e.note)}</p>` : ''}
    ${COMMENTS.length ? `<h4>Comment (${COMMENTS.length})</h4>${COMMENTS.map((x, i) => `<div class="ag-com">
      <div class="grow"><a href="${esc(x.link)}" target="_blank" rel="noopener"><b>@${esc(x.club_handle)}</b> ${esc(x.club || '')} ↗</a>
      ${x.about ? `<small>${esc(x.about)}</small>` : ''}<q>${esc(x.comment)}</q></div>
      <span class="ag-btns"><button class="btn sm" data-act="ag-copy" data-i="${i}">Copy comment</button><button class="btn sm ghost" data-act="ag-done" data-k="c:${esc(x.link)}">Done ✓</button></span></div>`).join('')}` : '<p class="ag-none">All of today’s comments are done. New ones come at 06:45 tomorrow.</p>'}
    ${follow.length ? `<h4>Follow (${follow.length})</h4><p class="ag-none" style="margin:0 0 8px">Tap <b>✓</b> when you’ve followed, or if you already follow them.</p><div class="ag-fol">${follow.map(f => `<div class="ag-f"><a href="${ig(f.handle)}" target="_blank" rel="noopener"><b>@${esc(f.handle)}</b><small>${esc(f.club)}</small></a><button class="btn sm ghost" data-act="ag-done" data-k="f:${esc(f.handle)}" title="Done">✓</button></div>`).join('')}</div>` : '<p class="ag-none">All of today’s follows are done.</p>'}
  </div>`;
}

export default async function agents(){
  let data;
  try { data = MODE === 'demo' ? demoData() : await liveData(); }
  catch (e) { console.error(e); return `<div class="card empty">${e.code === 'permission-denied' ? 'You need Mail-outs access to see this. Ask Dave to tick it in NGL Admin → Team.' : 'Couldn’t load the agents.'}</div>`; }
  const list = data.agents || [], needs = list.filter(a => a.needs);
  if (!list.length) return '<div class="card empty">No agent report yet. It arrives with the next JustGo sync (07:10, 13:10, 19:10).</div>';
  return `<div class="ag-root">
  <p class="ag-lead">The NGL agents on Dave’s Mac: what each does, how it went, and what needs a person. The SAADI agents are in the SAADI Business Hub.</p>
  <div class="card ag-needs"><h3>Needs a person</h3>${needs.length ? needs.map(a => `<div class="ag-need"><b>${esc(a.name)}</b>: ${esc(a.needs)}</div>`).join('') : '<div class="ag-none">Nothing right now.</div>'}</div>
  ${engage(data.engage)}
  <div class="ag-grid">${list.map(card).join('')}</div>
  <small class="ag-at">${data.updatedAt ? 'Last updated ' + esc(when(data.updatedAt)) + ' · ' : ''}updates with the JustGo sync (07:10, 13:10, 19:10)</small>
</div>`;
}

export const AG = {
  'ag-done'(b){
    const d = done(); d.add(b.dataset.k); localStorage.setItem(DONE_KEY, JSON.stringify([...d].slice(-2000)));
    const row = b.closest('.ag-com, .ag-f'); if (row) row.remove();
  },
  async 'ag-copy'(b){
    const x = COMMENTS[+b.dataset.i]; if (!x) return;
    try { await navigator.clipboard.writeText(x.comment); b.textContent = 'Copied ✓'; } catch (_) { b.textContent = 'Couldn’t copy'; }
  }
};
