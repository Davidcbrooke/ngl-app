// Made-up results for ?demo and the automatic tests. No real gymnasts.
const KIDS = [['100001', 'Ava', 'Sample'], ['100002', 'Mia', 'Example'], ['100003', 'Isla', 'Test'], ['100004', 'Ella', 'Madeup']];
const APPS = ['Vault', 'Uneven Bars', 'Balance Beam', 'Floor'];
const enc = o => new TextEncoder().encode(JSON.stringify(o));
const xlsx = sheets => { const X = window.XLSX, wb = X.utils.book_new(); Object.entries(sheets).forEach(([n, r]) => X.utils.book_append_sheet(wb, X.utils.json_to_sheet(r), n)); return new Uint8Array(X.write(wb, {type: 'array', bookType: 'xlsx'})); };
export default function sample(){
  const row = (k, i, a) => ({memberId: k[0], club: i % 2 ? 'Example Gym Club' : 'Sample Gymnastics', ageCategory: '9-11', level: 'A', score: 12.5 - i * 0.3 + a * 0.1, country: 'England', region: i % 2 ? 'East' : 'West Midlands', trainingHrs: '2-5hrs', gender: 'Girls'});
  const old = Object.fromEntries(APPS.map((n, a) => [n, KIDS.map((k, i) => { const r = row(k, i, a); return {'Member ID': r.memberId, Club: r.club, 'Age Category': r.ageCategory, Level: r.level, 'Final Score': r.score, Country: r.country, Region: r.region, 'Training Hrs': r.trainingHrs, Gender: r.gender}; })]));
  return {
    'gymnast-names.xlsx': xlsx({Names: KIDS.map(k => ({Mid: k[0], FirstName: k[1], LastName: k[2]}))}),
    'corrections.json': enc({}), 'reassignments.json': enc({}),
    'SAMPLE_GYMNASTICS_2026-02-01_Girls_results.xlsx': xlsx(old),
    'elevien-data-2027/NGL_Sample_2027-02-07.json': enc({name: 'NGL Sample Competition', date: '2027-02-07', sheets: APPS.map((n, a) => ({apparatus: n, entries: KIDS.map((k, i) => ({...row(k, i, a), level: '1', name: k[1] + ' ' + k[2]}))}))})
  };
}
