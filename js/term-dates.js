// Term dates in one place: which week of term is it? Used by the Rotation Planner, the Recreational hub and the parents' app.
// (GYMNASTICS-RESULTS/NGL_Rotation_Live.html holds a small copy, and preschool/data.js follows the same rule: change them together.)
//   - Weeks run Monday to Sunday, and half term doesn't count.
//   - A term that starts on a Saturday or Sunday counts from that day, so every class has its FIRST lesson in Week 1
//     (Saturday 2 January and Monday 4 January are both Week 1, not Weeks 1 and 2).
//   - Next term can be set before this one ends: it waits in term.next and takes over when this term finishes.
const DAY = 864e5;
const num = d => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);          // a local date as a whole day number
const fromISO = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / DAY); };
const dow = n => (n + 3) % 7;                                                                    // 0 = Monday … 6 = Sunday
const monday = n => n - dow(n);
const toDate = n => { const u = new Date(n * DAY); return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate()); };
export const isoOf = n => new Date(n * DAY).toISOString().slice(0, 10);
export const dayNo = x => x instanceof Date ? num(x) : fromISO(x);
export const weekendStart = start => !!start && dow(fromISO(start)) >= 5;
export const anchorNo = start => { const n = fromISO(start); return dow(n) >= 5 ? n : monday(n); };
export const halfMonday = halfTerm => monday(fromISO(halfTerm));

// Where are we in a term? {wk, half, back (Date classes restart, during half term), anchor (Date week 1 starts)}
export function termPos(t, today){
  if (!t || !t.start) return null;
  const a = anchorNo(t.start), n = num(today || new Date()), h = t.halfTerm ? halfMonday(t.halfTerm) : null;
  const raw = Math.floor((n - a) / 7) + 1, half = h !== null && n >= h && n < h + 7;
  return {wk: raw - (h !== null && n >= h + 7 ? 1 : 0), half, back: half ? toDate(h + 7) : null, anchor: toDate(a)};
}
// The term to use today: this one, or next term once this one has finished (or next term has begun)
export function termNow(t, today){
  if (!t || !t.next || !t.next.start) return t;
  const p = termPos(t, today), n = num(today || new Date());
  if (p && p.wk <= (+t.weeks || 14) && n < anchorNo(t.next.start)) return t;
  return Object.assign({}, t, {halfTerm: ''}, t.next, {next: null});
}
export const termRunning = (t, today) => { const p = termPos(t, today); return !!p && p.wk >= 1 && p.wk <= (+t.weeks || 14); };
export const letterFor = (wk, W) => wk > W - 2 ? (wk === W - 1 ? 'A' : 'B') : (wk - 1) % 2 === 0 ? 'A' : 'B';
// The dates each teaching week covers: [{wk, from, to}] with day numbers, and {half: true, from, to} for half term
export function termWeeks(t){
  const a = anchorNo(t.start), h = t.halfTerm ? halfMonday(t.halfTerm) : null, W = +t.weeks || 14, out = [];
  let put = h === null;
  for (let wk = 1, n = a; wk <= W; wk++, n += 7) {
    if (!put && n >= h) { out.push({half: true, from: h, to: h + 6}); put = true; n += 7; }
    if (!put && n + 6 >= h && n < h) {                 // the break falls inside this Saturday-to-Friday week
      out.push({wk, from: n, to: n + 13, split: true}); out.push({half: true, from: h, to: h + 6}); put = true; n += 7; continue; }
    out.push({wk, from: Math.max(n, fromISO(t.start)), to: n + 6});
  }
  return out;
}
