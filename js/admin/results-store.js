// The results files, kept in the Club Hub database behind the code (resultsFiles/{id} = {path, data, rev, size, by, at}).
// They used to be public files in the GYMNASTICS-RESULTS repo; the same file names are kept as paths, e.g. 'corrections.json',
// 'elevien-data-2027/NGL_East_2027-02-07.json'. Only the NGL team (Results) can save (firestore.rules).
// rev goes up by one on every save, so two people can't silently overwrite each other's corrections.
import { fb } from '../firebase.js';

export const MAX = 1000000;                                     // the database holds just under 1 MB in one entry
const idOf = path => path.replace(/\//g, '~');
const bytes = d => typeof d === 'string' ? new TextEncoder().encode(d) : d.toUint8Array();

let cache = null;
export const forget = () => { cache = null; };
export function allFiles(){                                     // {path: {data: Uint8Array, rev, at}}
  return cache = cache || (async () => {
    const {fs, D} = await fb(), out = {};
    (await fs.getDocsFromServer(fs.collection(D, 'resultsFiles'))).forEach(d => { const x = d.data(); out[x.path] = {data: bytes(x.data), rev: x.rev || 0, at: x.at && x.at.toDate ? x.at.toDate() : null}; });
    return out;
  })().catch(e => { cache = null; throw e; });
}
export const json = u8 => JSON.parse(new TextDecoder().decode(u8));

// rev: the version you were working from. Leave it out to replace whatever is there (uploads, after asking).
export async function save(path, data, rev){
  const u8 = data instanceof Uint8Array ? data : new TextEncoder().encode(JSON.stringify(data));
  if (u8.length > MAX) throw new Error('That file is too big (over 1 MB).');
  const {fs, D, A} = await fb(), ref = fs.doc(D, 'resultsFiles', idOf(path));
  const next = await fs.runTransaction(D, async t => {
    const s = await t.get(ref), now = s.exists() ? s.data().rev || 0 : 0;
    if (rev !== undefined && rev !== now) throw new Error('Someone else has just changed this. Refresh the page and try again.');
    t.set(ref, {path, data: fs.Bytes.fromUint8Array(u8), rev: now + 1, size: u8.length, by: (A.currentUser || {}).email || '', at: fs.serverTimestamp()});
    return now + 1;
  });
  forget();
  return next;
}
export async function remove(path){ const {fs, D} = await fb(); await fs.deleteDoc(fs.doc(D, 'resultsFiles', idOf(path))); forget(); }

// What an uploaded file is and where it belongs. Throws a plain-English reason when it isn't a results file.
export const KIND = p => /names\.xlsx$/i.test(p) ? 'Gymnast names' : /^corrections\.json$/.test(p) ? 'Corrections' : /^reassignments\.json$/.test(p) ? 'BG number changes'
  : /unavailable/.test(p) ? 'Withdrawn gymnasts' : /performance/.test(p) ? 'Performance League results' : 'General League results';
export function place(name, u8, league, XLSX){
  if (/\.xlsx$/i.test(name)) {
    let rows; try { const wb = XLSX.read(u8, {type: 'array'}); rows = wb.SheetNames.flatMap(n => XLSX.utils.sheet_to_json(wb.Sheets[n], {defval: ''})); } catch (_) { throw new Error('This spreadsheet can’t be read.'); }
    const has = (...k) => rows.some(r => k.some(x => String(r[x] ?? '').trim()));
    if (name.toLowerCase() === 'gymnast-names.xlsx') { if (!has('Mid', 'BG Number', 'Member ID') || !has('FirstName', 'First Name')) throw new Error('The names file needs Mid and FirstName columns.'); return 'gymnast-names.xlsx'; }
    if (!has('Member ID', 'BG Number')) throw new Error('No Member ID column found, so this isn’t a results spreadsheet.');
    if (league === 'performance') throw new Error('Performance League results come from Elevien (.json files).');
    return name;
  }
  if (!/\.json$/i.test(name)) throw new Error('Only .xlsx and .json results files can be added.');
  let d; try { d = json(u8); } catch (_) { throw new Error('This file can’t be read.'); }
  if (/^(corrections|reassignments)\.json$/.test(name)) { if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('This isn’t a corrections file.'); return name; }
  if (name === 'unavailable.json') { if (!Array.isArray(d)) throw new Error('This isn’t a withdrawn gymnasts file.'); return name; }
  if (!d || !Array.isArray(d.sheets)) throw new Error('This isn’t an Elevien results file.');
  const year = (/^20\d\d/.exec(String(d.date || '')) || /20\d\d/.exec(name) || [])[0];
  if (!year) throw new Error('There’s no competition date in this file.');
  if (league === 'performance') return `elevien-data-${year}-performance/${name}`;
  return (year === '2026' ? 'elevien-data/' : `elevien-data-${year}/`) + name;
}
