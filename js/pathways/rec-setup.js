// Set up Recreational: four short steps (Your gym, Your term, Your classes, Check), one place only. Programmes → Recreational →
// Teach → Set up and the Rotation Planner's Recreational tab both show these same screens.
//   - Rules for who goes where: rec-rotation.js. Loading and saving: tools/rotation.js (recSource, recSaveDraft, recSave).
//   - Saves as you go: clubs/{uid}.recSetup = {step, draft (JSON), base, at}. Nothing coaches, families or the gym screen see
//     changes until Finish or Save changes, which writes the classes and the term together and clears the draft.
//   - base: a fingerprint of the saved set-up the draft started from. If that has changed since (Start a new term, another
//     computer), a finished club's old draft is dropped rather than put back over it.
import { esc, toast } from '../ui.js';
import { MODE } from '../data.js';
import { DAYS, COLOURS, PIECES, hasPiece, classLen, classRule, patternFor, sessionsFor, areaFor, stepName, setsFrom, usualLen } from './rec-rotation.js';
import { termNow, termPos, termRunning, termWeeks, letterFor, weekendStart, anchorNo, halfMonday, dayNo } from '../term-dates.js';
import * as planner from '../tools/rotation.js';
import rec, { planFor, coverage } from './recreational.js';

const HOME = '#/programmes/recreational';
const OPTS = {VT: [['table', 'Vault table'], ['block', 'Block only'], ['none', 'We don’t have this']], BM: [['beam', 'High, medium or low beam'], ['floor', 'Floor beam or bench'], ['none', 'We don’t have this']],
  BA: [['bars', 'Bars'], ['none', 'We don’t have this']], FT: [['fasttrack', 'Fast track and trampette'], ['tramp', 'Trampette only']]};
const FRESH = {warm: 'Floor', cool: 'Floor', FF: 'Forward floor', BF: 'Backward floor', VT: 'Vault', BM: 'Beam', BA: 'Bars', FT: 'Fast track'};
const PLANNER_START = JSON.stringify(['FLOOR', 'FORWARD FLOOR', 'BACKWARD FLOOR', 'VAULT', 'BEAM', 'BARS', 'FAST TRACK']);   // the planner's own starting names, before a club has chosen any
const ALL = Object.keys(PIECES);
const hm = m => `${(Math.floor(m / 60) + 11) % 12 + 1}:${String(m % 60).padStart(2, '0')}${m < 720 ? 'am' : 'pm'}`;
const inp = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const nice = n => n && n === n.toUpperCase() ? n[0] + n.slice(1).toLowerCase() : n;
const span = ds => { const ix = ds.map(d => DAYS.indexOf(d)).sort((a, b) => a - b); return ix.length > 2 && ix.at(-1) - ix[0] === ix.length - 1 ? `${DAYS[ix[0]]} to ${DAYS[ix.at(-1)]}` : ix.map(i => DAYS[i]).join(', '); };
const dd = n => new Date(n * 864e5).toLocaleDateString('en-GB', {day: 'numeric', month: 'short', timeZone: 'UTC'});
const longDay = iso => new Date(iso + 'T12:00').toLocaleDateString('en-GB', {weekday: 'long', day: 'numeric', month: 'long'});
const copy = x => JSON.parse(JSON.stringify(x));
const print = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + s.length; };

// ---------- the club's set-up, as the guide shows it ----------
// {pieces, map, warm [groups 1–3, groups 4–6], each (warm-up area by group, when it's more mixed than that), cool, term, sets, pattern}
export function gymOf(club, data){
  const r = (data && data.rec) || {}, t = termNow((club && club.recTerm) || {}) || {}, classes = r.classes || [], m = r.map || {};
  const own = classes.length || (r.map && JSON.stringify(['warm', 'FF', 'BF', 'VT', 'BM', 'BA', 'FT'].map(k => m[k])) !== PLANNER_START), map = Object.assign({}, FRESH, own ? m : {});
  const by = Array.from({length: 6}, (_, gi) => (r.warmBy && r.warmBy[gi]) || map.warm), plain = by.slice(0, 3).every(x => x === by[0]) && by.slice(3).every(x => x === by[3]);
  return {pieces: Object.assign({VT: 'table', BM: 'beam', BA: 'bars', FT: 'fasttrack'}, t.pieces || {}), map: Object.fromEntries(ALL.map(c => [c, map[c]])), warm: [by[0], by[3]], each: plain ? null : by, cool: map.cool || map.warm,
    term: {start: t.start || '', weeks: +t.weeks || 12, halfTerm: t.halfTerm || ''},
    sets: classes.length ? setsFrom(classes, t) : [{days: [], times: [], len: +t.classLen || 60, groups: 3, warm: null, cool: null, names: ['', '', '', '', '', '']}],
    pattern: r.pattern && Object.keys(r.pattern).length ? copy(r.pattern) : null};
}
const warmByOf = g => g.each ? Object.fromEntries(g.each.map((n, i) => [i, n])) : g.warm[0] === g.warm[1] ? {} : Object.fromEntries([0, 1, 2, 3, 4, 5].map(i => [i, g.warm[i < 3 ? 0 : 1]]));
const recOf = g => ({map: Object.assign({}, g.map, {warm: g.warm[0], cool: g.cool}), warmBy: warmByOf(g), pattern: g.pattern});
const termOf = g => ({classLen: usualLen(g.sets), pieces: g.pieces});
const classesOf = g => g.sets.flatMap(s => s.days.flatMap(day => s.times.map(start => ({s, day, start, end: start + s.len})))).sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || a.start - b.start);
const groupsOf = g => Math.max(0, ...g.sets.map(s => s.groups));
// One group's class: [{code, name, area, start, d}] for Week A or Week B
export function routeOf(g, c, gi, wk){ const r = recOf(g);
  return sessionsFor(Object.assign({}, c.s, {start: c.start}), gi, r, termOf(g)).map(x => { const code = wk === 'B' && x.codeB ? x.codeB : x.code; return {code, name: stepName(code), area: areaFor(r, gi, code), start: x.start, d: x.d}; }); }

// Where a club has got to, from its own record: for Home and the Overview
export function setupStatus(club){
  let n = 0; try { n = ((JSON.parse(club.rotaJson || '{}').rec || {}).classes || []).length; } catch (_) {}
  const d = club.recSetup && club.recSetup.draft ? club.recSetup : null;
  return {set: !!(n && club.recTerm && club.recTerm.start) || !!(club.recSample && !club.rotaJson), draft: !!d, step: d ? Math.min(4, +d.step || 1) : 1};
}

// ---------- state ----------
const W = {ready: false, err: '', g: null, live: null, base: '', set: false, step: 1, open: 0, others: [], areas: [], oldRows: [], club: null, u: {}, status: '', timer: null, busy: false};
const same = () => JSON.stringify(W.g) === JSON.stringify(W.live);
const freshUI = () => ({set: W.set ? -1 : 0, wk: 'A', cls: '', help: '', fold: '', err: '', split: undefined});
export const openAt = step => { W.open = step; };
// Load the club's set-up (and carry on from a saved draft). Moving around the app keeps what's on screen.
export async function prepare(){
  const src = await planner.recSource(true); W.err = src.err || (src.none ? 'This is an NGL team login with no club, so there’s nothing to set up here.' : '');
  if (W.err || !src.open) { W.ready = false; return; }
  const base = print(JSON.stringify([termNow(src.club.recTerm || {}) || {}, (src.data.rec && src.data.rec.classes && src.data.rec.classes.length ? src.data.rec : 0)]));
  W.club = src.club; W.oldRows = src.oldRows; W.areas = src.data.locations.map(l => l.name); W.others = othersIn(src.data, src.oldRows);
  if (!W.ready || W.base !== base) {
    const kept = W.ready ? null : src.club.recSetup, was = W.ready && !W.set ? W.g : null;
    W.live = gymOf(src.club, src.data); W.set = !!((src.data.rec && src.data.rec.classes || []).length && W.live.term.start); W.g = copy(W.live); W.base = base; W.step = 1; W.u = freshUI(); W.status = '';
    let d = null; if (kept && kept.draft) { try { d = JSON.parse(kept.draft); } catch (_) {} }
    if (d && (kept.base === base || !W.set)) {
      W.g = Object.assign(W.g, d); if (kept.base !== base && W.live.term.start) W.g.term = copy(W.live.term);   // dates set since then in Start a new term win
      W.step = Math.max(1, Math.min(4, +kept.step || 1)); W.u = freshUI(); if (!W.g.sets[W.u.set] || W.g.sets[W.u.set].times.length) W.u.set = W.g.sets.findIndex(s => !s.days.length || !s.times.length);
    } else if (was && !W.set) W.g = Object.assign(was, W.live.term.start ? {term: copy(W.live.term)} : {});
  }
  W.ready = true;
  if (W.open) { W.step = W.open; W.open = 0; W.u.err = ''; W.u.help = ''; }
}

// ---------- the club's other groups, for clashes and the week picture ----------
function othersIn(data, oldRows){
  const out = [];
  (data.groups || []).filter(g => !g.rec && !oldRows.includes(g.name)).forEach(g => DAYS.forEach(day => {
    const L = ((data.sessions && data.sessions[day] && data.sessions[day][g.id]) || []).slice().sort((a, b) => a.start_min - b.start_min); let run = null;
    L.forEach(s => { const e = s.start_min + s.duration; if (run && s.start_min <= run.end) { run.end = Math.max(run.end, e); run.list.push(s); } else out.push(run = {name: nice(g.name), day, start: s.start_min, end: e, rec: g.section === 'recreational', list: [s]}); });
  }));
  return out;
}
function clashes(g){
  const cs = classesOf(g), out = [], hit = new Set(), r = recOf(g), t = termOf(g);
  cs.forEach((a, i) => cs.slice(i + 1).forEach(b => { if (a.day === b.day && a.start < b.end && b.start < a.end) out.push(`${a.day}: your ${hm(a.start)} and ${hm(b.start)} classes overlap.`); }));
  cs.forEach(c => W.others.filter(o => o.day === c.day && o.start < c.end && c.start < o.end).forEach(o => {
    let where = '';
    for (let gi = 0; gi < c.s.groups && !where; gi++) for (const x of sessionsFor(Object.assign({}, c.s, {start: c.start}), gi, r, t)) {
      const A = areaFor(r, gi, x.code), B = x.codeB ? areaFor(r, gi, x.codeB) : A;
      const s = o.list.find(s => s.start_min < x.start + x.d && x.start < s.start_min + s.duration && !(s.shared && !x.codeB) && s.location !== 'TBC' && (planner.sameArea(s.location, A) || planner.sameArea(s.locationB || s.location, B)));
      if (s) { where = planner.sameArea(s.location, A) ? s.location : s.locationB || s.location; break; }
    }
    if (where) { hit.add(o); out.push(`${c.day}: your ${hm(c.start)} class is on at the same time as ${o.name} (${hm(o.start)} to ${hm(o.end)}, ${where.toLowerCase()}).`); }
  }));
  return {list: [...new Set(out)], hit};
}
function orderIssues(g){
  const out = [], n = groupsOf(g), has = hasPiece(g.pieces), on = ALL.filter(has), p = gi => patternFor(recOf(g), gi, has), low = c => PIECES[c][0].toLowerCase();
  for (let gi = 0; gi < n; gi++) { const miss = on.filter(c => !p(gi).A.includes(c) && !p(gi).B.includes(c)); if (miss.length) out.push(`${COLOURS[gi][0]} never goes on ${miss.map(low).join(' or ')}.`); }
  ['A', 'B'].forEach(w => [0, 1, 2].forEach(r => { const seen = {}; for (let gi = 0; gi < n; gi++) { const c = p(gi)[w][r]; if (!c) continue; if (seen[c] != null) out.push(`Week ${w}: ${COLOURS[seen[c]][0]} and ${COLOURS[gi][0]} are both on ${low(c)} in turn ${r + 1}.`); seen[c] = gi; } }));
  return out;
}
function sameName(g){ const has = hasPiece(g.pieces), by = {}; ALL.filter(has).forEach(c => { const k = String(g.map[c]).trim().toLowerCase(); (by[k] = by[k] || []).push(c); }); return Object.values(by).filter(x => x.length > 1); }
function problem(g, n){
  const t = g.term, cs = classesOf(g);
  if (n === 2) { if (!t.start) return 'Add the first day of term.'; if (t.halfTerm) { const h = halfMonday(t.halfTerm), a = anchorNo(t.start); if (h <= a || h >= a + t.weeks * 7) return 'Half term needs to be during the term. Check the two dates.'; } }
  if (n === 3) {
    if (g.sets.some(s => s.days.length && !s.times.length)) return 'Add a start time: choose the time, then press Add time.';
    if (g.sets.some(s => !s.days.length && s.times.length)) return 'Pick the days for each set of classes.';
    if (!cs.length) return 'Pick at least one day and one time.';
    const s = g.sets.find(s => s.len - classRule(s, termOf(g)).warm - classRule(s, termOf(g)).cool < 15); if (s) return `The warm-up and cool-down leave too little time on the pieces in your ${s.len}-minute classes.`;
  }
  return '';
}

// ---------- question marks: tap to open, tap again to close (works on phones, no hovering) ----------
const HELP = {
  have: ['What you have', 'Pick the closest match. If you don’t have a piece, choose “We don’t have this” and we leave it out of your lesson plan and your rotations.'],
  area: ['Your name for it', 'Type what your coaches call this part of the gym, such as “Beam 1” or “Bars by the window”. It shows on the gym screen, so children know where to go. If the name is already right, leave it.'],
  floor: ['Forward and backward floor', 'Two groups use the floor at the same time: one works on forward skills and one on backward skills. They need two separate areas, even if that’s two halves of the same floor.'],
  warm: ['Warm-up areas', 'Choose “Two areas” if you have more than three groups and they don’t all fit in one place.'],
  start: ['First day of term', 'The day of your very first class. If that’s a Saturday or Sunday, we count weeks from that day so every class starts on Week 1.'],
  half: ['Half term', 'Pick any day in the week you’re closed. That week is skipped and your weeks carry on afterwards. Leave it empty if you don’t close.'],
  weeks: ['Teaching weeks', 'How many lessons each child has this term. Don’t count half term. The last two are assessment weeks.'],
  ab: ['Week A and Week B', 'Each group does three pieces in Week A and the other three in Week B, so everyone does all six each fortnight. It changes by itself: you never need to switch it.'],
  sets: ['Adding your classes', 'Pick every day that has the same class times, then add the times once. If Saturday is different, press “Add classes on other days”.'],
  len: ['Class length', 'From the start of warm-up to the end of cool-down. We share the time out between the pieces.'],
  groups: ['Groups', 'How many groups are in the gym at the same time in one class. Each gets a colour and starts on a different piece. For example, 24 children in groups of 8 is 3 groups.'],
  mins: ['Warm-up and cool-down', 'Most clubs leave these alone. Making them longer gives less time on each piece.'],
  order: ['Rotation order', 'The order each group goes round the pieces. Ours keeps every group on a different piece, so only change it if your gym already runs in its own order.']
};
const q = k => `<button type="button" class="rs-q" data-rs="help" data-v="${k}" aria-expanded="${W.u.help === k}" aria-label="Help: ${HELP[k][0]}">?</button>`;
const tip = (...ks) => ks.includes(W.u.help) ? `<div class="rs-tip" role="note"><b>${HELP[W.u.help][0]}</b>${HELP[W.u.help][1]}<button type="button" class="rs-link" data-rs="help" data-v="${W.u.help}">Got it</button></div>` : '';
const dark = gi => [0, 1, 4].includes(gi) ? '#15123a' : '#fff';   // readable text on each group colour
const spot = gi => `<i class="rs-dot" style="background:${COLOURS[gi][1]}"></i>`;

// ---------- the four steps ----------
const STEPS = [['Your gym', 'What you have'], ['Your term', 'Dates and half term'], ['Your classes', 'Days and times'], ['Check', 'See it working']];
const head = () => `<h2 class="flow-h">Set up Recreational</h2><p class="lead">${W.set ? 'Your lesson plan, rotations, gym screen and parents’ app all follow this. Change what you need, then save.' : 'Four short steps. Your lesson plan, rotations, gym screen and parents’ app are all built from this. We save as you go, so you can stop and carry on later.'}</p>
  <div class="rs-steps">${STEPS.map(([a, b], i) => `<button type="button" data-rs="step" data-v="${i + 1}" class="${W.step === i + 1 ? 'on' : i + 1 < W.step || W.set ? 'done' : ''}" ${W.step === i + 1 ? 'aria-current="step"' : ''}>${i + 1}. ${a}<small>${b}</small></button>`).join('')}</div>`;
const statusText = () => W.status || (W.set && !same() ? 'You have changes that aren’t live yet.' : '');
function foot(){
  const last = W.step === 4, changed = !same(), label = W.busy ? 'Saving…' : W.set ? 'Save changes' : 'Finish';
  const save = W.set || last ? `<button type="button" class="btn" data-rs="save" ${W.busy ? 'disabled' : ''} ${W.set && !changed ? 'hidden' : ''}>${label}</button>` : '';
  const next = last ? '' : `<button type="button" class="btn ${W.set ? 'ghost' : ''}" data-rs="next">${['Next: your term', 'Next: your classes', 'Check my rotation'][W.step - 1]}</button>`;
  return `<p class="err" id="rsErr" role="alert">${esc(W.u.err || '')}</p><div class="rs-nav">${W.step > 1 ? '<button type="button" class="btn ghost" data-rs="back">Back</button>' : '<span></span>'}<span class="rs-right">${W.set ? `<button type="button" class="rs-link" data-rs="undo" ${changed ? '' : 'hidden'}>Undo my changes</button>` : ''}${next}${save}</span></div>
    <p class="rs-status" id="rsStatus" role="status">${esc(statusText())}</p>`;
}
const list = () => `<datalist id="rsAreas">${W.areas.map(a => `<option value="${esc(a)}">`).join('')}</datalist>`;
function s1(){
  const g = W.g, has = hasPiece(g.pieces), split = W.u.split ?? g.warm[0] !== g.warm[1], on = ALL.filter(has), dup = sameName(g).filter(x => x.includes('FF') && x.includes('BF')).length;
  return `<div class="card"><h2>What do you have, and where is it?</h2><p class="lead" style="margin-bottom:10px">Tell us which pieces you have, then what you call each area.</p>${tip('have', 'area', 'floor')}
    <div class="rs-kit rs-kh"><span></span><span>Piece ${q('floor')}</span><span>What you have ${q('have')}</span><span>Your name for it ${q('area')}</span></div>
    ${ALL.map(c => `<div class="rs-kit ${has(c) ? '' : 'off'}"><i style="background:${PIECES[c][1]}"></i><b>${PIECES[c][0]}</b>${OPTS[c] ? `<select data-rk="piece" data-c="${c}" aria-label="${PIECES[c][0]}: what you have">${OPTS[c].map(([v, l]) => `<option value="${v}" ${g.pieces[c] === v ? 'selected' : ''}>${l}</option>`).join('')}</select>` : '<span class="rs-none">Always included</span>'}
      ${has(c) ? `<label class="rs-nm"><span>Your name for it</span><input data-rk="area" data-c="${c}" list="rsAreas" maxlength="40" value="${esc(g.map[c])}" placeholder="e.g. ${PIECES[c][0]} 1" aria-label="${PIECES[c][0]}: your name for this area"></label>` : '<span class="rs-none">Left out of your plan</span>'}</div>`).join('')}
    <p class="rs-warn" id="rsDup" ${dup ? '' : 'hidden'}>Forward and backward floor have the same name. Two groups use them at once, so give each half its own name.</p></div>
  <div class="card"><h2>Warm-up and cool-down ${q('warm')}</h2>${tip('warm')}
    ${g.each ? `<p>Your groups warm up in their own areas: ${g.each.slice(0, Math.max(groupsOf(g), 1)).map((n, i) => `${COLOURS[i][0]} on <b>${esc(n)}</b>`).join(', ')}.</p><button type="button" class="btn ghost" data-rs="split" data-v="">Choose again</button>`
      : `<div class="chips" style="margin:8px 0 12px"><button type="button" class="chip ${split ? '' : 'on'}" aria-pressed="${!split}" data-rs="split" data-v="">Everyone together</button><button type="button" class="chip ${split ? 'on' : ''}" aria-pressed="${split}" data-rs="split" data-v="1">Two areas</button></div>`}
    <div class="rs-g3">${g.each ? '' : `<label class="rs-f">${split ? 'Orange, Yellow and Blue warm up on' : 'Warm up on'}<input data-rk="warm" data-i="0" list="rsAreas" maxlength="40" value="${esc(g.warm[0])}"></label>${split ? `<label class="rs-f">Red, Green and Purple warm up on<input data-rk="warm" data-i="1" list="rsAreas" maxlength="40" value="${esc(g.warm[1])}"></label>` : ''}`}<label class="rs-f">Cool down on<input data-rk="cool" list="rsAreas" maxlength="40" value="${esc(g.cool)}"></label></div></div>
  <div class="card"><h2>How it looks on your gym screen</h2><p class="lead" style="margin-bottom:10px">Change a name above and watch it change here.</p><div class="rs-gym"><div class="rs-boxes">${on.map((c, i) => { let k = [0, 1, 2, 3, 4, 5].findIndex(x => patternFor(recOf(g), x, has).A[0] === c); if (on.length < 6 || k < 0) k = i;
    return `<div class="rs-bx" style="order:${k};background:${COLOURS[k][1]};color:${dark(k)}"><h3>${COLOURS[k][0]}</h3><div class="n" data-prev="${c}">${esc(g.map[c])}</div></div>`; }).join('')}</div></div></div>${list()}`;
}
function weeksBox(){
  const t = W.g.term, w = t.start ? termWeeks(t) : [], now = termNow(W.club.recTerm || {}) || {}, wait = now === W.club.recTerm && now.next, half = w.find(x => x.half), mid = half && w.find(x => !x.half && x.from < half.from && x.to > half.to), later = W.set && termRunning(now) && now.start !== t.start && t.start && dayNo(new Date()) < anchorNo(t.start);
  return `${w.length ? `<div class="rs-weeks" tabindex="0" role="region" aria-label="Your term, week by week">${w.map(x => x.half ? `<div class="wH"><b>Off</b>${dd(x.from)}<br>to ${dd(x.to)}</div>` : `<div class="w${letterFor(x.wk, t.weeks)}"><b>${x.wk} · ${letterFor(x.wk, t.weeks)}</b>${dd(x.from)}<br>${x.wk > t.weeks - 2 ? 'Assessment' : 'to ' + dd(x.to)}</div>`).join('')}</div>` : ''}
    ${t.start && weekendStart(t.start) ? `<p class="rs-note">Term starts at the weekend, so weeks count from that day. Every class has its first lesson in Week 1.${mid ? ` Half term falls inside Week ${mid.wk}: weekend classes have it before the break, weekday classes after.` : ''}</p>` : ''}
    ${later ? '<p class="rs-note">Your current term carries on until it finishes, then this one takes over.</p>' : wait ? `<p class="rs-note">Next term is already set: ${longDay(now.next.start)}, ${now.next.weeks} weeks. It takes over by itself when this term finishes.</p>` : ''}`;
}
function s2(){
  const t = W.g.term, weeks = [...new Set([10, 11, 12, 13, 14, 15, t.weeks])].sort((a, b) => a - b);
  return `<div class="card"><h2>When is your term?</h2>${tip('start', 'half')}<div class="rs-g2" style="margin-top:10px"><div class="rs-f2"><span><label for="rsStart">First day of term</label> ${q('start')}</span><input id="rsStart" type="date" data-rk="start" value="${esc(t.start)}"></div><div class="rs-f2"><span><label for="rsHalf">Half term</label> <small>(any day in the week off)</small> ${q('half')}</span><input id="rsHalf" type="date" data-rk="half" value="${esc(t.halfTerm)}"></div></div>
    <p class="rs-lab">Teaching weeks <small>(not counting half term)</small> ${q('weeks')}</p>${tip('weeks')}<div class="chips">${weeks.map(n => `<button type="button" class="chip ${t.weeks === n ? 'on' : ''}" aria-pressed="${t.weeks === n}" data-rs="weeks" data-v="${n}">${n}</button>`).join('')}</div>
    <div id="rsWeeks">${weeksBox()}</div><p class="lead" style="margin:10px 0 0">Weeks swap between A and B by themselves. The last two weeks are for assessment. ${q('ab')}</p>${tip('ab')}</div>`;
}
function setCard(s, i){
  const g = W.g, r = classRule(s, termOf(g)), lens = [...new Set([45, 60, 75, 90, s.len])].sort((a, b) => a - b);
  if (i !== W.u.set && s.days.length && s.times.length) return `<div class="rs-set fold"><div><h2>${span(s.days)}</h2><b>${s.times.map(hm).join(', ')}</b><small>${s.len} minutes · ${s.groups} group${s.groups > 1 ? 's' : ''}</small></div><button type="button" class="btn ghost" data-rs="openset" data-i="${i}" aria-label="Change ${span(s.days)} classes">Change</button></div>`;
  return `<div class="rs-set"><div class="hd"><h2>${s.days.length ? span(s.days) : 'Which days?'}</h2>${g.sets.length > 1 ? `<button type="button" class="rs-link" data-rs="delset" data-i="${i}">Remove</button>` : ''}</div>
    <div class="chips">${DAYS.map(d => `<button type="button" class="chip ${s.days.includes(d) ? 'on' : ''}" data-rs="day" data-i="${i}" data-v="${d}" aria-pressed="${s.days.includes(d)}" aria-label="${d}">${d.slice(0, 3)}</button>`).join('')}</div>
    <div class="rs-g2"><div><p class="rs-lab">How long? ${q('len')}</p><div class="chips">${lens.map(n => `<button type="button" class="chip ${s.len === n ? 'on' : ''}" aria-pressed="${s.len === n}" data-rs="len" data-i="${i}" data-v="${n}">${n} min</button>`).join('')}</div></div>
      <div><p class="rs-lab">How many groups? ${q('groups')}</p><div class="chips">${[1, 2, 3, 4, 5, 6].map(n => `<button type="button" class="chip ${s.groups === n ? 'on' : ''}" aria-pressed="${s.groups === n}" aria-label="${n} group${n > 1 ? 's' : ''}" data-rs="groups" data-i="${i}" data-v="${n}">${n}</button>`).join('')}</div></div></div>
    ${tip('len', 'groups')}<p class="rs-lab">Start times on ${s.days.length > 1 ? 'each of these days' : 'this day'}</p><div class="chips">${s.times.map(t => `<span class="rs-time">${hm(t)}<button type="button" data-rs="deltime" data-i="${i}" data-v="${t}" aria-label="Remove ${hm(t)}">×</button></span>`).join('')}<span class="rs-addt"><input type="time" step="300" id="rsT${i}" data-add="${i}" value="${inp(s.times.length ? Math.min(1425, s.times.at(-1) + s.len) : 960)}" aria-label="New start time"><button type="button" class="btn ghost" data-rs="addtime" data-i="${i}">Add time</button></span></div>
    <details ${W.u.fold === 'c' + i ? 'open' : ''} data-fold="c${i}"><summary>Change the warm-up time, or name your groups</summary><p class="rs-tip">${HELP.mins[1]}</p><div class="rs-g2"><label class="rs-f">Warm-up (minutes)<input type="number" min="0" max="30" data-rk="wmin" data-i="${i}" value="${r.warm}"></label><label class="rs-f">Cool-down (minutes)<input type="number" min="0" max="30" data-rk="cmin" data-i="${i}" value="${r.cool}"></label></div>
      <p class="rs-lab">Group names <small>(only if you don’t use the colours)</small></p><div class="rs-g3">${Array.from({length: s.groups}, (_, gi) => `<label class="rs-f">${spot(gi)}${COLOURS[gi][0]}<input data-rk="name" data-i="${i}" data-g="${gi}" maxlength="30" value="${esc(s.names[gi] || '')}" placeholder="${COLOURS[gi][0]}"></label>`).join('')}</div></details></div>`;
}
function s3(){
  const g = W.g, cs = classesOf(g), cl = clashes(g);
  return `<h2>When are your classes? ${q('sets')}</h2>${tip('sets')}${g.sets.map(setCard).join('')}<button type="button" class="btn ghost" data-rs="addset" style="margin:0 0 16px">Add classes on other days</button>
    ${cs.length ? `<div class="card"><h2>Your week</h2><p class="lead" style="margin-bottom:10px">${cs.length} Recreational class${cs.length > 1 ? 'es' : ''} a week${W.others.some(o => o.rec || cl.hit.has(o)) ? ', shown with your other classes in grey' : ''}</p><div class="rs-cal">${DAYS.map(d => `<div><h3>${d.slice(0, 3)}</h3>${[...cs.filter(c => c.day === d).map(c => ({at: c.start, h: `<div class="b">${hm(c.start)}<br>${c.s.len} min</div>`})), ...W.others.filter(o => o.day === d && (o.rec || cl.hit.has(o))).map(o => ({at: o.start, h: `<div class="b o ${cl.hit.has(o) ? 'x' : ''}">${hm(o.start)}<br>${esc(o.name)}</div>`}))].sort((a, b) => a.at - b.at).map(x => x.h).join('')}</div>`).join('')}</div></div>` : ''}
    ${cl.list.length ? `<div class="card attn"><h2>Worth checking</h2>${cl.list.map(c => `<p>${esc(c)}</p>`).join('')}</div>` : ''}`;
}
// ---------- the rotation, class by class ----------
const pick = g => { const cs = classesOf(g); return cs.find(c => c.day + c.start === W.u.cls) || cs[0]; };
const picker = g => `<label class="rs-f" style="max-width:300px">Class<select data-rk="cls">${classesOf(g).map(c => `<option value="${c.day + c.start}" ${pick(g) === c || W.u.cls === c.day + c.start ? 'selected' : ''}>${c.day} ${hm(c.start)}</option>`).join('')}</select></label>`;
const wkBtns = () => `<div class="chips">${['A', 'B'].map(w => `<button type="button" class="chip ${W.u.wk === w ? 'on' : ''}" aria-pressed="${W.u.wk === w}" data-rs="wk" data-v="${w}">Week ${w}</button>`).join('')}</div>`;
function grid(g, wk){ const c = pick(g); return `<div class="rs-scroll" tabindex="0" role="region" aria-label="Rotations for ${c.day} ${hm(c.start)}, Week ${wk}"><table class="rs-rot"><tbody>${Array.from({length: c.s.groups}, (_, gi) => `<tr><th scope="row">${spot(gi)}${esc((c.s.names && c.s.names[gi]) || COLOURS[gi][0])}</th>${routeOf(g, c, gi, wk).map(x => `<td class="${PIECES[x.code] ? '' : 'ends'}" style="${PIECES[x.code] ? 'background:' + PIECES[x.code][1] : ''}">${x.name}<small>${hm(x.start)} · ${esc(x.area)}</small></td>`).join('')}</tr>`).join('')}</tbody></table></div>`; }
function orderBox(){
  const g = W.g, has = hasPiece(g.pieces), p = gi => patternFor(recOf(g), gi, has);
  return `<details data-fold="pat" ${W.u.fold === 'pat' ? 'open' : ''}><summary>Change the rotation order</summary><p class="lead" style="margin:6px 0 10px">${g.pattern ? 'This is your club’s own order.' : 'This is the NGL standard order.'} ${HELP.order[1]}</p>
    <div class="rs-scroll" tabindex="0" role="region" aria-label="Rotation order"><table class="rs-pat"><tbody><tr><th></th><th colspan="3">Week A: 1st, 2nd, 3rd</th><th colspan="3">Week B: 1st, 2nd, 3rd</th></tr>${Array.from({length: groupsOf(g)}, (_, gi) => `<tr><th scope="row">${spot(gi)}${COLOURS[gi][0]}</th>${['A', 'B'].map(w => [0, 1, 2].map(r => { const c = p(gi)[w][r]; return `<td>${c ? `<select data-rk="pat" data-g="${gi}" data-w="${w}" data-r="${r}" aria-label="${COLOURS[gi][0]}, Week ${w}, turn ${r + 1}">${ALL.filter(has).map(k => `<option value="${k}" ${k === c ? 'selected' : ''}>${PIECES[k][0]}</option>`).join('')}</select>` : ''}</td>`; }).join('')).join('')}</tr>`).join('')}</tbody></table></div>${g.pattern ? '<button type="button" class="rs-link" data-rs="std">Use the NGL standard order instead</button>' : ''}</details>`;
}
const tick = (good, a, b) => `<div class="rs-tick ${good ? '' : 'w'}"><span aria-hidden="true">${good ? '✓' : '!'}</span><div>${good ? a : b}</div></div>`;
function s4(){
  const g = W.g, bad = problem(g, 2) || problem(g, 3); if (bad) return `<div class="card attn"><h2>One thing to add first</h2><p>${esc(bad)}</p></div>`;
  const cl = clashes(g).list, pi = orderIssues(g), dup = sameName(g), n = classesOf(g).length;
  return `<div class="card"><h2>This is what your groups will do ${q('ab')}</h2>${tip('ab')}<div class="rs-pick">${picker(g)}${wkBtns()}</div>${grid(g, W.u.wk)}${orderBox()}</div>
    <div class="card"><h2>We’ve checked</h2>${tick(!pi.length, 'Every group goes on every piece each fortnight, and no two groups are on the same piece.', pi.map(esc).join('<br>'))}${tick(!cl.length, 'None of your classes clash.', cl.map(esc).join('<br>'))}
      ${dup.length ? tick(false, '', dup.map(x => `${x.map(c => PIECES[c][0]).join(' and ')} have the same name, “${esc(g.map[x[0]])}”. Children won’t know which part to go to.`).join('<br>')) : ''}${tick(true, `${n} class${n > 1 ? 'es' : ''} a week for ${g.term.weeks} weeks, starting ${longDay(g.term.start)} on Week 1, A.`)}<div id="rsCover"></div></div>
    ${W.oldRows.length && !g.pattern ? `<div class="card"><h2>Your old colour rows</h2><p>Your Weekly Planner has rows called ${W.oldRows.map(esc).join(', ')}. We can copy their rotation order and areas into this set-up.</p><button type="button" class="btn ghost" data-rs="oldrows">Copy from my old rows</button></div>`
      : W.oldRows.length && W.set && same() ? `<div class="card"><h2>Your old colour rows</h2><p>Your Recreational groups are built from this set-up now, so the old ${W.oldRows.map(esc).join(', ')} rows on the Weekly Planner can go.</p><button type="button" class="btn ghost" data-rs="delrows">Delete the old rows</button></div>` : ''}`;
}
// Does the lesson plan still teach every tested skill in this term? (Needs the programme, so it's filled in after the page shows.)
async function cover(){
  const box = document.getElementById('rsCover'); if (!box) return;
  try {
    const g = W.g, plan = await planFor(Object.assign({custom: true, startBlock: 1}, g.term, termOf(g))); if (!plan || document.getElementById('rsCover') !== box) return;
    const need = plan.coverage.reduce((a, c) => a + c.need, 0), got = plan.coverage.reduce((a, c) => a + c.got, 0);
    box.innerHTML = tick(got === need, 'Every tested skill is taught before assessment.', `${need - got} of the ${need} tested skills won’t fit before assessment. A longer term or 60-minute classes would fit them in, or teach them in a catch-up session.`) + `<details><summary>What your plan covers, book by book</summary>${coverage(plan)}</details>`;
  } catch (e) { console.warn('Plan check not available', e); }
}

// ---------- screens ----------
const inner = () => W.err ? `<div class="card empty">${esc(W.err)}<div class="btn-row" style="justify-content:center"><button type="button" class="btn ghost" data-rs="retry">Try again</button></div></div>` : !W.ready ? '<div class="card empty">Loading your set-up…</div>' : head() + [s1, s2, s3, s4][W.step - 1]() + foot();
export const html = () => `<div id="rsRoot" class="rs">${inner()}</div>`;
// After the page is drawn: load if it isn't yet, and fill in the lesson plan check
export async function mount(){ if (!W.ready && !W.err) { await prepare(); redraw(); } else if (document.getElementById('rsRoot') && W.step === 4) cover(); }
function redraw(top){
  const root = document.getElementById('rsRoot'); if (!root) { if (document.getElementById('rsRota')) window.NGL_RENDER && window.NGL_RENDER(); return; }
  const a = document.activeElement, at = a && root.contains(a) ? ['rs', 'rk', 'i', 'v', 'c', 'g', 'w', 'r'].filter(k => a.dataset[k] != null).map(k => `[data-${k}="${CSS.escape(a.dataset[k])}"]`).join('') : '', y = scrollY;
  root.innerHTML = inner(); if (W.ready && W.step === 4) cover();
  if (top) { root.scrollIntoView(); window.scrollBy(0, -90); const h = root.querySelector('.rs-steps [aria-current]'); if (h) h.focus({preventScroll: true}); }
  else { window.scrollTo(0, y); const f = at && root.querySelector(at); if (f) f.focus({preventScroll: true}); }
}
// Teach → Class rotations: every class, both weeks, as saved (not a draft)
export function rotationsHTML(g, now, coach){
  const cs = classesOf(g);
  if (!cs.length) return `<h2 class="flow-h">Class rotations</h2><div class="card"><p>${coach ? 'Your club hasn’t added its Recreational classes yet.' : 'Add your classes in Set up and every group’s rotation shows here.'}</p>${coach ? '' : `<button class="btn" data-act="rec-setup" data-step="3">Add my classes</button>`}</div>`;
  if (!W.u.wk || !W.rota) { W.u = Object.assign(freshUI(), W.u); W.u.wk = now && !now.outside ? now.week : 'A'; W.rota = true; }
  if (!cs.some(c => c.day + c.start === W.u.cls)) { const d = DAYS[(new Date().getDay() + 6) % 7], m = new Date().getHours() * 60 + new Date().getMinutes(), t = cs.find(c => c.day === d && c.end > m) || cs.find(c => c.day === d); W.u.cls = t ? t.day + t.start : ''; }
  return `<div id="rsRota" class="rs"><h2 class="flow-h">Class rotations</h2><p class="lead">${now && !now.outside ? `This is Week ${now.week}. ` : ''}Pick a class to see where every group goes.</p>
    <div class="card"><div class="rs-pick">${picker(g)}${wkBtns()}</div>${grid(g, W.u.wk)}${coach ? '' : `<div class="btn-row"><button class="btn" data-act="rec-golive">Go Live</button><button class="btn ghost" data-act="rp-recprint">Print both weeks</button><button class="btn ghost" data-act="rec-setup" data-step="4">Change the order</button></div>`}</div>
    ${coach ? '' : '<p class="lead">Squads and your other classes are on the <a href="#/tools/rotation">Weekly Planner</a>.</p>'}</div>`;
}
// The top of the Recreational Overview: set up, carry on, or the six things clubs come back for
export function overviewTop(){
  if (!W.ready) return '';
  const draft = !same(), carry = (t, s, b) => `<div class="card rs-carry"><div><h2>${t}</h2><p>${s}</p></div><button class="btn" data-act="rec-setup">${b}</button></div>`;
  if (!W.set) return `<div class="rs">${draft || W.step > 1 ? carry(`Set-up: step ${W.step} of 4`, `Next: ${STEPS[W.step - 1][0].toLowerCase()}. We’ve saved everything so far.`, 'Carry on') : carry('Set up Recreational', 'Four short steps: your gym, your term, your classes, then check. Your lesson plan, rotations, gym screen and parents’ app are all built from it.', 'Start')}</div>`;
  const big = (act, extra, t, s, pri) => `<button data-act="${act}" ${extra} class="${pri ? 'pri' : ''}"><b>${t}</b><small>${s}</small></button>`;
  return `<div class="rs">${draft ? carry('Changes not saved yet', 'You started changing your set-up. Coaches and families still see the old one.', 'Carry on') : ''}
    <div class="rs-big">${big('rec-golive', '', 'Go Live', 'Show the rotations on your gym screen', 1)}<a href="${HOME}/teach"><b>Run your class</b><small>Step by step, for coaches</small></a>${big('rp-newterm', '', 'Start a new term', 'New dates. Your classes stay the same')}
      ${big('rec-setup', 'data-step="3"', 'Change my classes', 'Days, times and groups')}${big('rec-setup', 'data-step="1"', 'Change my gym', 'Equipment and area names')}${big('rp-recprint', '', 'Print', 'Both weeks on one page')}</div>
    <div class="card rs-carry"><div><h2>Share with your coaches</h2><p>Run your class and the lesson plans open on their own phones. No login needed.</p></div><button class="btn ghost" data-act="rec-share">Get the coach link</button></div></div>`;
}
export const liveGym = () => W.live;

// ---------- save as you go ----------
function say(t){ W.status = t; const el = document.getElementById('rsStatus'); if (el) el.textContent = statusText(); }
async function saveDraft(){
  clearTimeout(W.timer); W.timer = null; if (!W.ready || W.busy) return;
  const has = !!(W.club.recSetup && W.club.recSetup.draft), want = !same() || (!W.set && W.step > 1); if (!want && !has) return say('');
  const d = want ? {step: W.step, draft: JSON.stringify(W.g), base: W.base, at: new Date().toISOString()} : null;
  if (!W.set) say('Saving…');
  try { await planner.recSaveDraft(d); W.club = Object.assign({}, W.club, {recSetup: d}); say(W.set ? '' : MODE === 'demo' ? 'Saved (sample data: nothing is stored)' : 'Saved. You can stop here and carry on later.'); }
  catch (e) { console.error(e); say('Not saved: check your connection. We’ll try again when you change something.'); }
}
function changed(){ W.u.err = ''; W.status = ''; clearTimeout(W.timer); W.timer = setTimeout(saveDraft, 1200); }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && W.timer) saveDraft(); });
function goStep(n){
  for (let k = 2; k < Math.min(n, 4); k++) { const e = problem(W.g, k); if (e) { W.step = k; W.u.err = e; return redraw(true); } }
  W.u.err = ''; W.u.help = ''; W.step = n; if (n === 3 && W.set) W.u.set = -1; redraw(true); saveDraft();
}
async function save(){
  const bad = [2, 3].find(k => problem(W.g, k)); if (bad) { W.step = bad; W.u.err = problem(W.g, bad); return redraw(true); }
  if (W.busy) return; W.busy = true; clearTimeout(W.timer); W.timer = null; W.u.err = ''; redraw();
  const g = W.g, first = !W.set, step = W.step;
  try {
    const r = await planner.recSave({sets: g.sets, map: Object.assign({}, g.map, {warm: g.warm[0], cool: g.cool}), warmBy: warmByOf(g), pattern: g.pattern, pieces: g.pieces, term: g.term});
    W.ready = false; W.rota = false; rec.reset(); await prepare(); W.busy = false;
    if (first) { toast('Recreational is set up. Everything is live.'); location.hash = HOME; if (document.getElementById('rsRoot') && !location.hash.startsWith('#/programmes')) redraw(); }
    else { W.step = step; redraw(); toast(r.later ? 'Saved. Your new dates take over when this term finishes.' : 'Saved. Your coaches, families and gym screen now follow this.'); }
  } catch (e) { console.error(e); W.busy = false; W.ready = true; W.u.err = 'Couldn’t save just now. Check your connection and try again: your changes are still here.'; redraw(); }
}

// ---------- buttons and boxes ----------
const ACT = {
  retry: async () => { W.err = ''; W.ready = false; redraw(); await prepare(); redraw(); },
  step: b => goStep(+b.dataset.v), back: () => goStep(W.step - 1), next: () => { const e = problem(W.g, W.step); if (e) { W.u.err = e; return redraw(); } goStep(W.step + 1); }, save,
  undo: () => { W.g = copy(W.live); W.u = freshUI(); W.status = ''; redraw(); saveDraft(); },
  help: b => { W.u.help = W.u.help === b.dataset.v ? '' : b.dataset.v; redraw(); },
  split: b => { const g = W.g; g.each = null; W.u.split = !!b.dataset.v; if (!W.u.split) g.warm[1] = g.warm[0]; changed(); redraw(); },
  weeks: b => { W.g.term.weeks = +b.dataset.v; changed(); redraw(); },
  day: b => { const s = W.g.sets[b.dataset.i], d = b.dataset.v; s.days = DAYS.filter(x => x === d ? !s.days.includes(d) : s.days.includes(x)); W.u.set = +b.dataset.i; changed(); redraw(); },
  addtime: b => { const i = +b.dataset.i, s = W.g.sets[i], v = document.getElementById('rsT' + i).value; if (!v) return; const [h, m] = v.split(':').map(Number), t = h * 60 + m; if (!s.times.includes(t)) s.times.push(t); s.times.sort((x, y) => x - y); W.u.set = i; changed(); redraw(); },
  deltime: b => { const s = W.g.sets[b.dataset.i]; s.times = s.times.filter(t => t !== +b.dataset.v); W.u.set = +b.dataset.i; changed(); redraw(); },
  len: b => { const s = W.g.sets[b.dataset.i]; s.len = +b.dataset.v; s.warm = null; s.cool = null; changed(); redraw(); },
  groups: b => { W.g.sets[b.dataset.i].groups = +b.dataset.v; changed(); redraw(); },
  openset: b => { W.u.set = +b.dataset.i; redraw(); },
  addset: () => { const l = W.g.sets.at(-1); W.u.set = W.g.sets.length; W.g.sets.push({days: [], times: [], len: l.len, groups: l.groups, warm: null, cool: null, names: ['', '', '', '', '', '']}); changed(); redraw(); },
  delset: b => { W.g.sets.splice(+b.dataset.i, 1); W.u.set = -1; changed(); redraw(); },
  wk: b => { W.u.wk = b.dataset.v; redraw(); },
  std: () => { W.g.pattern = null; W.u.fold = 'pat'; changed(); redraw(); },
  oldrows: () => { const o = planner.recFromOldRows(), g = W.g; if (!o.n) return toast('Couldn’t find a rotation in those rows', false);
    g.pattern = o.pattern; Object.entries(o.map).forEach(([c, n]) => { if (PIECES[c]) g.map[c] = n; }); if (o.map.cool) g.cool = o.map.cool;
    const by = Array.from({length: 6}, (_, i) => o.warmBy[i] || o.map.warm || g.warm[0]); g.warm = [by[0], by[3]]; g.each = by.slice(0, 3).every(x => x === by[0]) && by.slice(3).every(x => x === by[3]) ? null : by;
    changed(); redraw(); toast(`Copied the order for ${o.n} group${o.n === 1 ? '' : 's'}. Check it, then save.`); },
  delrows: async () => { if (await planner.recDeleteOldRows()) { await prepare(); redraw(); toast('Old rows deleted'); } }
};
const mine = el => el.closest && el.closest('#rsRoot, #rsRota');
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-rs]'); if (b && mine(b)) ACT[b.dataset.rs](b); });
document.addEventListener('toggle', e => { const d = e.target.dataset && e.target.dataset.fold; if (d && mine(e.target)) { if (e.target.open) W.u.fold = d; else if (W.u.fold === d) W.u.fold = ''; } }, true);
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset && e.target.dataset.add && mine(e.target)) { e.preventDefault(); ACT.addtime({dataset: {i: e.target.dataset.add}}); } });
// Save shows from the first letter typed; leaving the box then works out whether anything really changed
const saveBtns = off => document.querySelectorAll('#rsRoot [data-rs=save], #rsRoot [data-rs=undo]').forEach(b => { b.hidden = off; });
document.addEventListener('input', e => { const x = e.target.dataset; if (!x || !x.rk || x.rk === 'cls' || !mine(e.target)) return; if (W.set) saveBtns(false); if (x.rk !== 'area') return; const n = document.querySelector(`#rsRoot [data-prev="${x.c}"]`); if (n) n.textContent = e.target.value.trim() || PIECES[x.c][0]; });
// Boxes being typed in never redraw the page (a tap on Next straight after typing must still land); only pick-lists do
document.addEventListener('change', e => {
  const x = e.target.dataset, g = W.g; if (!x || !x.rk || !mine(e.target)) return; let v = e.target.value;
  if (x.rk === 'cls') { W.u.cls = v; return redraw(); }
  const text = d => { v = v.trim() || d; e.target.value = v; return v; }, mins = k => { const n = Math.max(0, Math.min(30, Math.round(+v) || 0)), s = g.sets[x.i]; s[k] = null; if (classRule(s, termOf(g))[k] !== n) s[k] = n; e.target.value = n; };
  if (x.rk === 'area') g.map[x.c] = text(PIECES[x.c][0]);
  else if (x.rk === 'warm') { g.warm[x.i] = text('Floor'); if (x.i === '0' && !document.querySelector('#rsRoot [data-rk=warm][data-i="1"]')) g.warm[1] = g.warm[0]; }
  else if (x.rk === 'cool') g.cool = text('Floor');
  else if (x.rk === 'start') g.term.start = v; else if (x.rk === 'half') g.term.halfTerm = v;
  else if (x.rk === 'wmin') mins('warm'); else if (x.rk === 'cmin') mins('cool');
  else if (x.rk === 'name') g.sets[x.i].names[x.g] = v.trim();
  else if (x.rk === 'piece') g.pieces[x.c] = v;
  else if (x.rk === 'pat') { const has = hasPiece(g.pieces), all = Object.fromEntries([0, 1, 2, 3, 4, 5].map(gi => [gi, copy((g.pattern && g.pattern[gi]) || patternFor(null, gi))])); if (!has('VT') || !has('BM') || !has('BA')) all[x.g] = copy(patternFor({pattern: all}, +x.g, has)); all[x.g][x.w][+x.r] = v; g.pattern = all; W.u.fold = 'pat'; }
  changed();
  if (['piece', 'pat'].includes(x.rk)) return redraw();
  const err = document.getElementById('rsErr'), wk = document.getElementById('rsWeeks'), dup = document.getElementById('rsDup'); if (err) err.textContent = '';
  if (wk) wk.innerHTML = weeksBox(); if (dup) dup.hidden = !sameName(g).some(y => y.includes('FF') && y.includes('BF'));
  if (W.set) saveBtns(same());
  say('');
});
