// NGL Admin · Results. Copied word for word from GYMNASTICS-RESULTS/admin-corrections.html ("Result corrections and data quality"):
// the same BG number reassignments, search by Member ID, corrections per gymnast, active corrections list and the Data Quality
// conflicts check with "Apply Fix". Only the shell, look and data layer changed.
// Data: the results files in the Club Hub database (results-store.js), behind the code. They were public files in the GYMNASTICS-RESULTS
// repo until Dec 2026, saved with a GitHub token; now an NGL login is enough. The Results files tab adds, replaces and removes them.
// ?demo uses sample data in memory and never writes.
import { MODE } from '../data.js';
import * as store from './results-store.js';
import { esc as esc0, toast } from '../ui.js';

var CORRECTIONS_FILE = "corrections.json";
var REASSIGNMENTS_FILE = "reassignments.json";
var NAMES_FILE = "gymnast-names.xlsx";

var AGE_OPTIONS = ["6-8", "9-11", "12-14", "15+"];
var LEVEL_OPTIONS = ["A", "B", "C"];
var TRAINING_OPTIONS = ["2-5hrs", "6-10hrs"];
var GENDER_OPTIONS = ["Girls", "Boys"];
var CHECK_FIELDS = ["ageCategory", "level", "trainingHrs", "gender"];
var fieldLabels = {ageCategory: "Age Category", level: "Level", trainingHrs: "Training Hrs", gender: "Gender"};

const DEMO = MODE === 'demo';
const S = {
  loaded: null, failed: false, status: {s: 'loading', m: 'Loading...'},
  allData: [], corrections: {}, correctionsRev: 0, reassignments: {}, reassignmentsRev: 0, files: {}, league: 'general', uploads: [], namesLookup: {},
  dqFieldFilter: 'ageCategory', searchId: '', shown: ''
};
const redraw = () => window.NGL_RENDER && window.NGL_RENDER();
function esc(s){ return esc0(s || ""); }       // the original shows nothing for 0 / empty

function setStatus(s, m){
  S.status = {s, m};
  const d = document.getElementById('rsDot'), t = document.getElementById('rsStatusText');
  if (d) d.className = 'rs-dot ' + s; if (t) t.textContent = m;
}

// ---------- data (same files and URLs as the original) ----------
let xlsxLoad = null;
function loadXlsx(){
  if (window.XLSX) return Promise.resolve();
  return xlsxLoad = xlsxLoad || new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
    s.onload = res; s.onerror = () => { xlsxLoad = null; rej(new Error('Spreadsheet reader didn’t load')); }; document.head.appendChild(s);
  });
}
function readNames(u8){
  var wb = XLSX.read(u8, {type: "array"});
  XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {defval: ""}).forEach(function(r){
    var id = String(r["Mid"] || r["BG Number"] || r["Member ID"] || "").trim();
    var fn = String(r["FirstName"] || r["First Name"] || "").trim();
    var ln = String(r["LastName"] || r["Last Name"] || "").trim();
    if (id) S.namesLookup[id] = (fn + " " + ln).trim();
  });
}
function readCompetition(filename, u8){
  var wb = XLSX.read(u8, {type: "array"});
  var out = [];
  wb.SheetNames.forEach(function(sn){
    XLSX.utils.sheet_to_json(wb.Sheets[sn], {defval: ""}).forEach(function(r){
      var id = String(r["Member ID"] || r["BG Number"] || "").trim();
      if (!id) return;
      out.push({
        memberId: id,
        club: String(r["Club"] || "").trim(),
        ageCategory: String(r["Age Category"] || r["AgeCategory"] || "").trim(),
        level: String(r["Level"] || "").trim().toUpperCase(),
        score: r["Final Score"] !== undefined ? r["Final Score"] : (r["FinalScore"] !== undefined ? r["FinalScore"] : (r["Score"] || "")),
        region: String(r["Region"] || "").trim(),
        trainingHrs: String(r["Training Hrs"] || r["TrainingHrs"] || r["Training Hours"] || "").trim(),
        gender: String(r["Gender"] || "").trim(),
        apparatus: sn,
        competition: filename.replace(/\.[^.]+$/, "").replace(/_/g, " ")
      });
    });
  });
  return out;
}
// Any failure here stops the page: saving corrections over a list that didn't load would lose them.
async function readAll(){
  const files = S.files = await store.allFiles();
  S.namesLookup = {}; S.allData = [];
  if (files[NAMES_FILE]) readNames(files[NAMES_FILE].data);
  Object.keys(files).filter(p => !p.includes('/') && /\.xlsx$/i.test(p) && p.toLowerCase() !== NAMES_FILE).forEach(p => { S.allData = S.allData.concat(readCompetition(p, files[p].data)); });
  [[CORRECTIONS_FILE, 'corrections'], [REASSIGNMENTS_FILE, 'reassignments']].forEach(([f, k]) => { S[k] = files[f] ? store.json(files[f].data) : {}; S[k + 'Rev'] = files[f] ? files[f].rev : 0; });
}

/* Sample data (?demo): made-up gymnasts and competitions, some with clashing details between competitions */
function demoData(){
  const G = [
    ['9100101', 'Amelia Hart', 'Riverside Gym Academy', ['Girls', '9-11', 'A', '2-5hrs'], ['Girls', '9-11', 'A', '2-5hrs']],
    ['9100102', 'Isla Morgan', 'Riverside Gym Academy', ['Girls', '12-14', 'B', '6-10hrs'], ['Girls', '9-11', 'B', '6-10hrs']],
    ['9100103', 'Freya Collins', 'Northgate Gymnastics Club', ['Girls', '12-14', 'B', '2-5hrs'], ['Girls', '12-14', 'C', '6-10hrs']],
    ['9100104', 'Noah Bennett', 'Northgate Gymnastics Club', ['Boys', '9-11', 'A', '2-5hrs'], ['Boys', '9-11', 'A', '2-5hrs']],
    ['9100105', 'Ruby Shah', 'Hillview Gymnastics', ['Girls', '15+', 'C', '6-10hrs'], ['Girls', '15+', 'C', '6-10hrs']],
    ['9100106', 'Leo Turner', 'Hillview Gymnastics', ['Boys', '12-14', 'B', '6-10hrs'], ['Boys', '12-14', 'B', '2-5hrs']],
    ['9100107', 'Poppy Evans', 'Riverside Gym Academy', ['Girls', '6-8', 'A', '2-5hrs'], ['Boys', '6-8', 'A', '2-5hrs']]
  ];
  const comps = ['RIVERSIDE GYM 2026-03-01 Results', 'NORTHGATE GYMNASTICS 2026-05-10 Results'];
  const app = {Girls: ['Vault', 'Bars', 'Beam', 'Floor'], Boys: ['Floor', 'Pommel', 'Vault']};
  const all = [];
  G.forEach(([id, , club, a, b], gi) => [a, b].forEach((v, ci) => app[v[0]].slice(0, 2).forEach((ap, k) => all.push({
    memberId: id, club, gender: v[0], ageCategory: v[1], level: v[2], trainingHrs: v[3], region: 'East',
    score: (10.4 + ((gi * 7 + ci * 3 + k * 5) % 19) / 10).toFixed(2), apparatus: ap, competition: comps[ci]}))));
  S.allData = all;
  S.namesLookup = Object.fromEntries(G.map(g => [g[0], g[1]]).concat([['9100199', 'Mia Clarke']]));
  S.corrections = {'9100106': {gender: 'Boys', ageCategory: '12-14', level: 'B', trainingHrs: '6-10hrs'}};
  S.reassignments = {'9100991': '9100199'};
  S.files = Object.fromEntries(['RIVERSIDE_GYM_2026-03-01_Results.xlsx', 'NORTHGATE_GYMNASTICS_2026-05-10_Results.xlsx', 'gymnast-names.xlsx', 'corrections.json', 'reassignments.json'].map(p => [p, {rev: 1, at: new Date(2026, 4, 11)}]));
}

async function load(){
  setStatus("loading", "Loading data...");
  if (DEMO) { demoData(); setStatus("ok", "Ready · " + S.allData.length + " entries loaded"); return; }
  try {
    await loadXlsx();
    await readAll();
    setStatus("ok", "Ready · " + S.allData.length + " entries loaded");
  } catch (e) { console.error(e); S.failed = true; setStatus("error", "Failed to load"); }
}

/* Save corrections or reassignments. Sample data: in memory only. */
async function saveFile(file, key){
  if (DEMO) { setStatus("ok", "Saved"); toast('Saved (sample data: nothing is written)'); setTimeout(function(){ setStatus("ok", "Ready"); }, 2000); return; }
  setStatus("loading", "Saving...");
  try {
    S[key + 'Rev'] = await store.save(file, S[key], S[key + 'Rev']);
    setStatus("ok", "Saved"); toast('Saved'); setTimeout(function(){ setStatus("ok", "Ready"); }, 2000);
  } catch (e) {                                     // show what's really saved, not the change that didn't go through
    console.error(e); store.forget(); S.loaded = null; toast("Could not save: " + (e.code === 'permission-denied' ? 'your login can’t change results.' : e.message), false);
  }
}
const saveCorrections = () => saveFile(CORRECTIONS_FILE, 'corrections');
const saveReassignments = () => saveFile(REASSIGNMENTS_FILE, 'reassignments');

// ---------- Results files tab ----------
function filesTab(){
  const paths = Object.keys(S.files).sort((a, b) => store.KIND(a).localeCompare(store.KIND(b)) || a.localeCompare(b));
  const day = d => d ? d.toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric'}) : '—';
  return `<h2 class="rs-sec">Add results</h2>
    <form class="card rs-box" id="rsUpForm"><h3 class="rs-box-title">Add or replace results files</h3>
      <p class="rs-note">Competition spreadsheets (.xlsx), Elevien results (.json) or gymnast-names.xlsx. Clubs and families with a code see them straight away; nobody else can.</p>
      <label class="field"><span>League</span><select id="rsLeague"><option value="general"${S.league === 'general' ? ' selected' : ''}>General League</option><option value="performance"${S.league === 'performance' ? ' selected' : ''}>Performance League</option></select></label>
      <label class="field"><span>Files</span><input id="rsFiles" type="file" multiple accept=".xlsx,.json"/></label>
      <button class="btn" type="submit">Add files</button>
      <div id="rsUpLog" role="status">${S.uploads.map(u => `<p class="rs-note"${u.ok ? '' : ' style="color:#c6152e"'}><b>${esc(u.name)}</b>: ${esc(u.msg)}</p>`).join('')}</div></form>
    <h2 class="rs-sec">Results files <span class="rs-count">${paths.length}</span></h2>
    ${paths.length ? `<div class="card rs-tablecard"><table class="rs-tbl" id="rsFileList"><tr><th>File</th><th>What it is</th><th>Added</th><th></th></tr>${paths.map(p =>
      `<tr><td><b>${esc(p.split('/').pop())}</b></td><td>${esc(store.KIND(p))}</td><td>${day(S.files[p].at)}</td><td class="rs-act">${/^(corrections|reassignments)\.json$/.test(p) ? '' : `<button class="btn sm ghost rs-del" data-act="rs-file-del" data-path="${esc(p)}">Remove</button>`}</td></tr>`).join('')}</table></div>` : '<div class="card empty">No results files yet.</div>'}`;
}
async function upload(list){
  S.uploads = [];
  await loadXlsx();
  const todo = [];
  for (const f of list) {
    try { const u8 = new Uint8Array(await f.arrayBuffer()); if (u8.length > store.MAX) throw new Error('This file is too big (over 1 MB).'); todo.push({name: f.name, u8, path: store.place(f.name, u8, S.league, window.XLSX)}); }
    catch (e) { S.uploads.push({name: f.name, ok: false, msg: 'Not added. ' + e.message}); }
  }
  const there = todo.filter(t => S.files[t.path]);
  if (there.length && !confirm('Replace ' + (there.length === 1 ? 'this file' : 'these files') + '?\n\n' + there.map(t => t.name).join('\n'))) { S.uploads = there.map(t => ({name: t.name, ok: false, msg: 'Not replaced.'})).concat(S.uploads); there.forEach(t => todo.splice(todo.indexOf(t), 1)); }
  for (const t of todo) {
    try {
      if (DEMO) S.files[t.path] = {rev: 1, at: new Date()}; else await store.save(t.path, t.u8);
      S.uploads.push({name: t.name, ok: true, msg: 'Added to ' + store.KIND(t.path) + '.'});
    } catch (e) { console.error(e); S.uploads.push({name: t.name, ok: false, msg: 'Not added. ' + (e.code === 'permission-denied' ? 'Your login can’t change results.' : e.message)}); }
  }
  if (!DEMO) S.loaded = null;
  redraw();
}

// ---------- Corrections tab ----------
function correctionsTab(){
  const reassignments = S.reassignments, namesLookup = S.namesLookup;
  var html = '';
  // BG Number Reassignment
  html += '<h2 class="rs-sec">BG Number Reassignments <span class="rs-count">' + Object.keys(reassignments).length + '</span></h2>';
  html += '<div class="card rs-box">';
  html += '<h3 class="rs-box-title">Reassign a BG Number</h3>';
  html += '<p class="rs-note">Use this to correct a BG number that was entered incorrectly. All results for the wrong number will automatically show under the correct number.</p>';
  html += '<div class="rs-reassign">';
  html += '<label class="field"><span>Wrong BG Number</span><input id="rsFrom" type="text" inputmode="numeric" placeholder="e.g. 1234567"/></label>';
  html += '<label class="field"><span>Correct BG Number</span><input id="rsTo" type="text" inputmode="numeric" placeholder="e.g. 7654321"/></label>';
  html += '<button class="btn" data-act="rs-reassign">Save</button>';
  html += '</div></div>';

  var rids = Object.keys(reassignments);
  if (rids.length) {
    html += '<div class="card rs-tablecard"><table class="rs-tbl" id="rsReassignments"><tr><th>Wrong BG Number</th><th>Correct BG Number</th><th>Name (Correct)</th><th></th></tr>';
    rids.forEach(function(from){
      var to = reassignments[from];
      html += '<tr><td class="rs-mono rs-old">' + esc(from) + '</td>';
      html += '<td class="rs-mono rs-new">' + esc(to) + '</td>';
      html += '<td><b>' + esc(namesLookup[to] || "—") + '</b></td>';
      html += '<td class="rs-act"><button class="btn sm ghost rs-del" data-act="rs-unreassign" data-from="' + esc(from) + '">Remove</button></td></tr>';
    });
    html += '</table></div>';
  } else {
    html += '<div class="card empty rs-gap">No BG number reassignments saved yet.</div>';
  }

  // Search
  html += '<h2 class="rs-sec">Search &amp; Correct <span class="rs-count" id="rsCorrCount">' + Object.keys(S.corrections).length + ' corrections</span></h2>';
  html += '<form class="card rs-box" id="rsSearchForm"><h3 class="rs-box-title">Search by Member ID</h3>';
  html += '<div class="rs-search"><label class="field"><span class="rs-sr">Member ID</span><input id="rsSearch" type="text" inputmode="numeric" placeholder="Enter Member ID e.g. 4936998" value="' + esc(S.searchId) + '"/></label>';
  html += '<button class="btn" type="submit">Search</button></div></form>';
  html += '<div id="rsResults">' + (S.shown ? searchResults(S.shown) : '') + '</div>';

  // Active corrections
  html += '<h2 class="rs-sec">Active Corrections</h2>';
  html += '<div id="rsCorrList">' + correctionsList() + '</div>';
  return html;
}

function searchResults(id){
  var entries = S.allData.filter(function(e){ return e.memberId === id; });
  if (!entries.length) return '<div class="card empty">No results found for Member ID <strong>' + esc(id) + '</strong></div>';
  var name = S.namesLookup[id] || "";
  var corr = S.corrections[id] || {}, first = entries[0];
  var html = '<div class="card rs-gym" data-id="' + esc(id) + '">';
  html += '<div class="rs-gym-head"><div class="rs-gym-id">Member ID: ' + esc(id) + '</div><div class="rs-gym-name">' + (name ? esc(name) + ' · ' : '') + esc(corr.club || first.club || "Unknown Club") + '</div></div>';
  // One correction per gymnast (that's how corrections.json works): it applies to every result below
  html += '<div class="rs-fix"><b>Correct this gymnast</b><small>Applies to all ' + entries.length + ' result' + (entries.length === 1 ? '' : 's') + ' below. Values left as they are keep what the spreadsheet says.</small><div class="rs-fix-grid">';
  html += editBox("gender", first.gender, corr.gender, GENDER_OPTIONS, "Gender");
  html += editBox("ageCategory", first.ageCategory, corr.ageCategory, AGE_OPTIONS, "Age Cat.");
  html += editBox("level", first.level, corr.level, LEVEL_OPTIONS, "Level");
  html += editBox("trainingHrs", first.trainingHrs, corr.trainingHrs, TRAINING_OPTIONS, "Training Hrs");
  html += '<label class="rs-edit' + (corr.club && corr.club !== first.club ? ' modified' : '') + '"><span>Club</span><input id="rs-club-override" type="text" value="' + esc(corr.club || "") + '" placeholder="' + esc(first.club || "Club name") + '" data-orig=""></label>';
  html += '</div></div>';
  html += '<table class="rs-tbl rs-results"><tr><th>Competition</th><th>Apparatus</th><th>Score</th><th>Gender</th><th>Age Cat.</th><th>Level</th><th>Training Hrs</th></tr>';
  var cell = function(orig, c){ return c && c !== orig ? '<td class="rs-val modified" title="Spreadsheet: ' + esc(orig || "blank") + '">' + esc(c) + '</td>' : '<td class="rs-val">' + esc(orig || "—") + '</td>'; };
  entries.forEach(function(e){
    html += '<tr><td class="rs-comp">' + esc(e.competition) + '</td><td><b>' + esc(e.apparatus) + '</b></td><td class="rs-score">' + esc(parseFloat(e.score) || e.score || "—") + '</td>';
    html += cell(e.gender, corr.gender) + cell(e.ageCategory, corr.ageCategory) + cell(e.level, corr.level) + cell(e.trainingHrs, corr.trainingHrs) + '</tr>';
  });
  html += '</table>';
  html += '<div class="rs-gym-foot"><div>Changes apply to <strong>all results</strong> for this gymnast.</div>';
  html += '<button class="btn sm" data-act="rs-save-gym" data-id="' + esc(id) + '">Save Corrections</button>';
  html += '</div></div>';
  return html;
}

function editBox(field, original, corrected, options, label){
  var current = corrected || original;
  var isModified = corrected && corrected !== original;
  var s = '<label class="rs-edit' + (isModified ? ' modified' : '') + '" id="rs-gym-' + field + '"><span>' + esc(label) + '</span><select data-orig="' + esc(original) + '">';
  if (options.indexOf(current) < 0) s += '<option value="' + esc(current || "") + '" selected>' + esc(current || "—") + '</option>';
  options.forEach(function(o){ s += '<option value="' + esc(o) + '"' + (current === o ? ' selected' : '') + '>' + esc(o) + '</option>'; });
  s += '</select></label>';
  return s;
}

function correctionsList(){
  var ids = Object.keys(S.corrections);
  if (!ids.length) return '<div class="card empty">No corrections saved yet.</div>';
  var html = '<div class="card rs-tablecard"><table class="rs-tbl" id="rsCorrTable"><tr><th>Member ID</th><th>Name</th><th>Club</th><th>Gender</th><th>Age Cat.</th><th>Level</th><th>Training Hrs</th><th></th></tr>';
  ids.forEach(function(id){
    var c = S.corrections[id];
    var orig = S.allData.find(function(e){ return e.memberId === id; }) || {};
    html += '<tr data-id="' + esc(id) + '"><td class="rs-mono">' + esc(id) + '</td><td><b>' + esc(S.namesLookup[id] || "—") + '</b></td>';
    html += corrCell(orig.club, c.club) + corrCell(orig.gender, c.gender) + corrCell(orig.ageCategory, c.ageCategory) + corrCell(orig.level, c.level) + corrCell(orig.trainingHrs, c.trainingHrs);
    html += '<td class="rs-act"><button class="btn sm ghost rs-del" data-act="rs-uncorrect" data-id="' + esc(id) + '">Remove</button></td></tr>';
  });
  html += '</table></div>';
  return html;
}

function corrCell(original, corrected){
  if (corrected && corrected !== original) {
    return '<td><span class="rs-was">' + esc(original || "—") + '</span><span class="rs-arrow">→</span><span class="rs-changed">' + esc(corrected) + '</span></td>';
  }
  return '<td>' + esc(corrected || original || "—") + '</td>';
}

// ---------- Data Quality tab ----------
function qualityTab(){
  var gymnasts = {};
  S.allData.forEach(function(e){
    if (!e.memberId) return;
    if (!gymnasts[e.memberId]) gymnasts[e.memberId] = {memberId: e.memberId, values: {}};
    CHECK_FIELDS.forEach(function(f){
      if (!gymnasts[e.memberId].values[f]) gymnasts[e.memberId].values[f] = [];
      var val = e[f] || "";
      if (val && !gymnasts[e.memberId].values[f].some(function(v){ return v.value === val; })) {
        gymnasts[e.memberId].values[f].push({value: val, competition: e.competition});
      }
    });
  });
  var conflicts = [];
  Object.values(gymnasts).forEach(function(g){
    var hasConflict = CHECK_FIELDS.some(function(f){ return g.values[f] && g.values[f].length > 1; });
    if (hasConflict) conflicts.push(g);
  });
  var totalGymnasts = Object.keys(gymnasts).length;
  var html = '<div class="grid g3 rs-dq-summary">';
  html += '<div class="card stat rs-dq-card" id="rsDqConflicts"><b class="' + (conflicts.length === 0 ? "rs-okn" : "rs-warnn") + '">' + conflicts.length + '</b><span>Gymnasts with conflicts</span></div>';
  html += '<div class="card stat rs-dq-card"><b>' + totalGymnasts + '</b><span>Total gymnasts</span></div>';
  html += '<div class="card stat rs-dq-card"><b class="rs-okn">' + (totalGymnasts - conflicts.length) + '</b><span>Clean records</span></div>';
  html += '</div>';
  if (!conflicts.length) return html + '<div class="card rs-allok"><svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M7.5 12.5l3 3 6-6.5"/></svg><b>All gymnast records are consistent!</b></div>';
  html += '<h2 class="rs-sec">Conflicts Found <span class="rs-count">' + conflicts.length + '</span></h2>';
  html += '<div class="card rs-filter"><label for="rsDqFilter">Show conflicts in:</label>';
  html += '<select id="rsDqFilter">';
  html += '<option value="all">All Fields</option>';
  Object.keys(fieldLabels).forEach(function(f){ html += '<option value="' + f + '"' + (S.dqFieldFilter === f ? ' selected' : '') + '>' + fieldLabels[f] + '</option>'; });
  html += '</select></div>';
  conflicts.forEach(function(g){
    var fieldsToShow = S.dqFieldFilter === "all" ? CHECK_FIELDS : [S.dqFieldFilter];
    var hasConflictInFilter = fieldsToShow.some(function(f){ return g.values[f] && g.values[f].length > 1; });
    if (!hasConflictInFilter) return;
    var name = S.namesLookup[g.memberId] || "";
    var corrAlready = S.corrections[g.memberId] || {};
    html += '<div class="card rs-flag" data-id="' + esc(g.memberId) + '"><div class="rs-flag-head"><div><span class="rs-mono rs-flag-id">' + esc(g.memberId) + '</span>' + (name ? '<span class="rs-flag-name">· ' + esc(name) + '</span>' : '') + '</div><button class="btn sm ghost rs-fix" data-act="rs-fix" data-id="' + esc(g.memberId) + '">Fix in Corrections →</button></div>';
    html += '<div class="rs-flag-body">';
    CHECK_FIELDS.forEach(function(f){
      if (S.dqFieldFilter !== "all" && f !== S.dqFieldFilter) return;
      if (!g.values[f] || g.values[f].length <= 1) return;
      var options = f === "ageCategory" ? AGE_OPTIONS : f === "level" ? LEVEL_OPTIONS : f === "trainingHrs" ? TRAINING_OPTIONS : GENDER_OPTIONS;
      html += '<div class="rs-field"><div class="rs-field-label">' + fieldLabels[f] + ' — ' + g.values[f].length + ' different values</div>';
      html += '<div class="rs-values">';
      g.values[f].forEach(function(v){ var isCorrected = corrAlready[f] && corrAlready[f] === v.value; html += '<div class="rs-value' + (isCorrected ? "" : " conflict") + '"><span>' + esc(v.value) + '</span><span class="rs-value-comp">' + esc(v.competition) + '</span></div>'; });
      html += '</div><div class="rs-dq-actions"><label class="rs-fix-label" for="rs-dq-' + esc(g.memberId) + '-' + f + '">Set correct value:</label><select id="rs-dq-' + esc(g.memberId) + '-' + f + '">';
      options.forEach(function(o){ html += '<option value="' + esc(o) + '"' + (corrAlready[f] === o ? ' selected' : '') + '>' + esc(o) + '</option>'; });
      html += '</select><button class="btn sm" data-act="rs-dq-apply" data-id="' + esc(g.memberId) + '" data-f="' + f + '">Apply Fix</button></div></div>';
    });
    html += '</div></div>';
  });
  return html;
}

// ---------- screen ----------
function banner(){
  if (DEMO) return '<div class="card rs-banner"><b>Sample data</b><small>Made-up gymnasts. Changes stay on this screen and nothing is saved.</small></div>';
  return '';
}

export default async function results(me = {}, parts = []){
  const tab = parts && ['quality', 'files'].includes(parts[0]) ? parts[0] : 'corrections';
  if (!S.loaded) S.loaded = load();
  await S.loaded;
  const status = `<div class="rs-status" role="status"><i class="rs-dot ${S.status.s}" id="rsDot"></i><span id="rsStatusText">${esc(S.status.m)}</span></div>`;
  const tabsHtml = `<div class="sub rs-tabs">${[['', 'Corrections', 'corrections'], ['quality', 'Data Quality', 'quality'], ['files', 'Results files', 'files']].map(([k, l, t]) =>
    `<a class="${t === tab ? 'on' : ''}" ${t === tab ? 'aria-current="page"' : ''} href="#/admin/results${k ? '/' + k : ''}">${l}</a>`).join('')}</div>`;
  const body = S.failed ? '<div class="card empty">The results couldn’t load. Check the connection and refresh the page.</div>'
    : tab === 'files' ? filesTab() : tab === 'quality' ? qualityTab() : correctionsTab();
  return `<div id="rsRoot" class="rs-root"><div class="rs-top"><p class="lead">Result corrections and data quality</p>${status}</div>
    ${banner()}${tabsHtml}${body}</div>`;
}

// ---------- buttons (data-act; the shell calls these with preventDefault) ----------
const val = id => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
export const RS = {
  'rs-reassign'(){
    var from = val('rsFrom'), to = val('rsTo');
    if (!from || !to) { toast("Please enter both BG numbers.", false); return; }
    if (from === to) { toast("The two BG numbers are the same.", false); return; }
    if (!confirm("Reassign all results from BG number " + from + " to " + to + "?\nThis will affect all competitions and tables.")) return;
    S.reassignments[from] = to;
    saveReassignments().then(redraw);
  },
  'rs-unreassign'(b){
    var from = b.dataset.from;
    if (!confirm("Remove reassignment for " + from + "? Results will revert to the original BG number.")) return;
    delete S.reassignments[from];
    saveReassignments().then(redraw);
  },
  'rs-save-gym'(b){
    var memberId = b.dataset.id;
    var fields = ["gender", "ageCategory", "level", "trainingHrs"];
    var corr = {};
    fields.forEach(function(f){   // one value per gymnast; only values that differ from the spreadsheet are saved
      var sel = document.querySelector("#rs-gym-" + f + " select");
      if (sel && sel.value && sel.value !== sel.dataset.orig) corr[f] = sel.value;
    });
    var clubOverride = document.getElementById("rs-club-override");
    if (clubOverride && clubOverride.value.trim()) corr.club = clubOverride.value.trim();
    if (!Object.keys(corr).length) { if (S.corrections[memberId]) { delete S.corrections[memberId]; S.searchId = S.shown = memberId; saveCorrections().then(redraw); } else toast("Nothing changed: every value matches the spreadsheet.", false); return; }
    S.corrections[memberId] = corr;
    S.searchId = S.shown = memberId;
    saveCorrections().then(redraw);
  },
  'rs-uncorrect'(b){
    var memberId = b.dataset.id;
    if (!confirm("Remove all corrections for Member ID " + memberId + "?")) return;
    delete S.corrections[memberId];
    S.searchId = S.shown = '';
    saveCorrections().then(redraw);
  },
  'rs-dq-apply'(b){
    var memberId = b.dataset.id, field = b.dataset.f;
    var sel = document.getElementById("rs-dq-" + memberId + "-" + field);
    if (!sel) return;
    if (!S.corrections[memberId]) S.corrections[memberId] = {};
    S.corrections[memberId][field] = sel.value;
    saveCorrections().then(redraw);
  },
  async 'rs-file-del'(b){
    const p = b.dataset.path;
    if (!confirm('Remove ' + p.split('/').pop() + '?\n\nIts results disappear from every league table. This can’t be undone, but you can add the file again.')) return;
    try { if (!DEMO) { await store.remove(p); S.loaded = null; } delete S.files[p]; toast('Removed'); } catch (e) { console.error(e); toast('Could not remove it: ' + (e.code === 'permission-denied' ? 'your login can’t change results.' : e.message), false); }
    redraw();
  },
  'rs-fix'(b){   // Fix in Corrections →: open the Corrections tab with this gymnast's results
    S.searchId = S.shown = b.dataset.id;
    if (location.hash === '#/admin/results') redraw(); else location.hash = '#/admin/results';
  }
};

const mine = e => e.target.closest && e.target.closest('#rsRoot');
document.addEventListener('submit', e => {
  if (!mine(e)) return;
  if (e.target.id === 'rsSearchForm') {
    e.preventDefault();
    var id = val('rsSearch');
    if (!id) { toast("Please enter a Member ID", false); return; }
    S.searchId = S.shown = id;
    const el = document.getElementById('rsResults'); if (el) el.innerHTML = searchResults(id);
  } else if (e.target.id === 'rsUpForm') {
    e.preventDefault();
    const fs = [...document.getElementById('rsFiles').files];
    if (!fs.length) { toast('Choose at least one file first.', false); return; }
    e.target.querySelector('button').disabled = true;
    upload(fs).catch(err => { console.error(err); toast('Could not add the files: ' + err.message, false); redraw(); });
  }
});
document.addEventListener('change', e => {
  if (!mine(e)) return;
  if (e.target.id === 'rsLeague') { S.league = e.target.value; return; }
  if (e.target.id === 'rsDqFilter') { S.dqFieldFilter = e.target.value; redraw(); return; }
  const cell = e.target.closest('.rs-edit');   // markModified: gold edge when the value differs from the spreadsheet
  if (cell && e.target.tagName === 'SELECT') cell.classList.toggle('modified', e.target.value !== e.target.dataset.orig);
  if (cell && e.target.id === 'rs-club-override') cell.classList.toggle('modified', !!e.target.value.trim());
});
document.addEventListener('input', e => { if (mine(e) && e.target.id === 'rsSearch') S.searchId = e.target.value.trim(); });
