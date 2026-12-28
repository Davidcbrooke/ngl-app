// Recreational rotations: ONE set of rules for who goes where and when. The Rotation Planner, the gym screen, the set-up
// guide, Class rotations, Run your class and the coach link all use these, so they can never disagree. No database, no screens.
//   class = {id, days[], start (minutes), groups 1–6, len?, warm?, cool?, names?[], pre?}   (the planner's rota.rec.classes)
//   rec   = {classes, map {warm, cool, FF, BF, VT, BM, BA, FT: area name}, warmBy? {group: area}, pattern? {group: {A: [], B: []}}}
//   term  = {classLen, pieces {VT, BM, BA, FT}}   (the club's recTerm)
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const COLOURS = [['Orange', '#F28C28'], ['Yellow', '#F5C518'], ['Blue', '#2F80ED'], ['Red', '#E5383B'], ['Green', '#2EAD5B'], ['Purple', '#8E44AD']];
// Name, and a colour dark enough for white text
export const PIECES = {FF: ['Forward floor', '#2f73c4'], VT: ['Vault', '#28793c'], BM: ['Beam', '#b9540f'], BF: ['Backward floor', '#1f4f8a'], BA: ['Bars', '#6a55cf'], FT: ['Fast track', '#b8322e']};
export const RULES = {45: {warm: 8, cool: 4}, 60: {warm: 10, cool: 5}, 75: {warm: 10, cool: 5}};
export const WEEK_A = ['FF', 'VT', 'BM'], WEEK_B = ['BF', 'BA', 'FT'];
const PER_SET = 3;   // groups on each rotation
const set = v => v != null && v !== '';

export const hasPiece = pieces => c => !['VT', 'BM', 'BA'].includes(c) || !pieces || pieces[c] !== 'none';
export const classDays = c => (c.days && c.days.length ? c.days : [c.day || 'Monday']).slice().sort((a, b) => DAYS.indexOf(a) - DAYS.indexOf(b));   // older saves had a single day
export const classLen = (c, t) => +(c && c.len) || +(t && t.classLen) || 60;
// Warm-up and cool-down: the class's own minutes, otherwise the usual for its length
export function classRule(c, t){ const d = RULES[classLen(c, t)] || RULES[60]; return {warm: c && set(c.warm) ? +c.warm : d.warm, cool: c && set(c.cool) ? +c.cool : d.cool}; }

// NGL standard order: groups 1–3 do the Week A pieces in Week A, groups 4–6 do the others, and they swap each week
export function stdPattern(gi, has = () => true){
  const a = gi < PER_SET, j = a ? gi : gi - PER_SET, A = WEEK_A.filter(has), B = WEEK_B.filter(has), turn = x => x.map((_, r) => x[(j + r) % x.length]);
  return a ? {A: turn(A), B: turn(B)} : {A: turn(B), B: turn(A)};
}
// The club's own order for a group, if it has set one
export function ownPattern(rec, gi, has = () => true){
  const p = rec && rec.pattern && rec.pattern[gi]; if (!p || !Array.isArray(p.A) || !Array.isArray(p.B)) return null;
  const A = p.A.filter(c => PIECES[c] && has(c)), B = p.B.filter(c => PIECES[c] && has(c));
  return A.length && B.length ? {A, B} : null;
}
export const patternFor = (rec, gi, has) => ownPattern(rec, gi, has) || stdPattern(gi, has);

// One class, one group: [{code, codeB (Week B, pieces only), start, d}] from warm-up to cool-down. Both weeks share the same times;
// when one week has fewer pieces (no bars, say) the group stays on its last piece for the extra turn.
export function sessionsFor(c, gi, rec, t){
  const len = classLen(c, t), r = classRule(c, t), p = patternFor(rec, gi, hasPiece(t && t.pieces)), n = Math.max(p.A.length, p.B.length);
  const teach = len - r.warm - r.cool, base = Math.floor(teach / n), out = [{code: 'warm', start: c.start, d: r.warm}];
  for (let i = 0, at = c.start + r.warm; i < n; i++) { const d = i === n - 1 ? teach - base * (n - 1) : base; out.push({code: p.A[i] || p.A.at(-1), codeB: p.B[i] || p.B.at(-1), start: at, d}); at += d; }
  out.push({code: 'cool', start: c.start + len - r.cool, d: r.cool});
  return out;
}
// Where a piece (or the warm-up or cool-down) is in this club's gym
export function areaFor(rec, gi, code){ const m = (rec && rec.map) || {}; return code === 'warm' ? (rec.warmBy && rec.warmBy[gi]) || m.warm : code === 'cool' ? m.cool || m.warm : m[code]; }
export const stepName = code => code === 'warm' ? 'Warm-up' : code === 'cool' ? 'Cool-down' : PIECES[code][0];

// ---------- the set-up guide shows classes in sets ("Monday to Friday at 4, 5 and 6"); the planner keeps one line per start time ----------
const cleanNames = c => Array.from({length: 6}, (_, i) => { const n = String((c.names && c.names[i]) || '').trim(); return n.toLowerCase() === COLOURS[i][0].toLowerCase() ? '' : n; });   // a group called "Purple" is just the purple group
export function setsFrom(classes, t){
  const by = {};
  (classes || []).forEach(c => {
    const days = classDays(c), len = classLen(c, t), names = cleanNames(c), warm = set(c.warm) ? +c.warm : null, cool = set(c.cool) ? +c.cool : null, k = JSON.stringify([days, len, +c.groups, warm, cool, names]);
    (by[k] = by[k] || {days, times: [], len, groups: +c.groups, warm, cool, names}).times.push(c.start);
  });
  const sets = Object.values(by); sets.forEach(s => { s.times = [...new Set(s.times)].sort((a, b) => a - b); });
  return sets.sort((a, b) => DAYS.indexOf(a.days[0]) - DAYS.indexOf(b.days[0]) || a.times[0] - b.times[0]);
}
// The usual class length, for the lesson plan (its rules are for 45, 60 and 75 minutes)
export function usualLen(sets){
  const n = {}; sets.forEach(s => { n[s.len] = (n[s.len] || 0) + s.days.length * s.times.length; });
  const top = +(Object.entries(n).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0] || [60])[0];
  return [45, 60, 75].reduce((a, b) => Math.abs(b - top) < Math.abs(a - top) ? b : a);
}
// Back to one line per start time. A line that was there before keeps its id and anything else saved on it.
export function classesFrom(sets, old, len, newId){
  const left = (old || []).slice(), take = f => { const i = left.findIndex(f); return i < 0 ? null : left.splice(i, 1)[0]; };
  const want = sets.flatMap(s => s.days.length ? s.times.map(start => ({s, start})) : []), found = want.map(({s, start}) => take(c => c.start === start && classDays(c).join() === s.days.join()));
  return want.map(({s, start}, i) => {
    const was = found[i] || take(c => c.start === start && classDays(c).some(d => s.days.includes(d))) || {}, c = Object.assign({}, was, {id: was.id || newId(), days: s.days.slice(), start, groups: s.groups});
    delete c.day; delete c.len; delete c.warm; delete c.cool; delete c.names;
    if (s.len !== len) c.len = s.len;
    if (set(s.warm)) c.warm = +s.warm; if (set(s.cool)) c.cool = +s.cool;
    if ((s.names || []).some(Boolean)) c.names = s.names.slice(0, 6);
    return c;
  });
}
