// "Is your club with British Gymnastics?" (29 Dec 2026): asked when a club registers, so NGL can see how many
// non-BG clubs are interested (NGL Admin > Clubs). Saved on the club record as affiliation: 'BG' or one of NON_BG, plus
// affiliationOther (typed) for 'Other'. Clubs that registered before this have no affiliation: treated as not asked.

export const NON_BG = [['Independent', 'Independent (no governing body)'], ['IGA', 'IGA'], ['NGA', 'NGA'], ['Other', 'Other']];
const known = k => NON_BG.some(x => x[0] === k);

export const isNonBg = c => !!c && known(c.affiliation);
// 'Non-BG: IGA', 'Non-BG: Other (name)', or '' for a BG club or one that hasn't been asked
export const affiliationLabel = c => isNonBg(c) ? 'Non-BG: ' + c.affiliation + (c.affiliation === 'Other' && c.affiliationOther ? ' (' + c.affiliationOther + ')' : '') : '';

// The question, with the BG club number (BG clubs) or the drop-down (non-BG clubs) under it. Nothing is chosen to start with
export function affiliationFields(){
  const opt = (v, t) => `<label class="aff-opt"><input type="radio" name="aff" value="${v}" required><b>${t}</b></label>`;
  return `<fieldset class="aff"><legend>Is your club with British Gymnastics?</legend><div class="aff-opts">${opt('bg', 'BG club')}${opt('non', 'Non-BG club')}</div></fieldset>
    <label class="field" data-aff="bg"><span>BG club number (optional)</span><input id="bg"></label>
    <label class="field" data-aff="non"><span>Who is your club with?</span><select id="affBody" required><option value="">Please choose</option>${NON_BG.map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label>
    <label class="field" data-aff="other"><span>Which organisation? (optional)</span><input id="affOther" maxlength="80"></label>`;
}

// Show only the boxes that go with the answer. Hidden ones are switched off so they never stop the form being sent
export function wireAffiliation(root){
  const paint = () => {
    const on = (root.querySelector('[name=aff]:checked') || {}).value || '', other = on === 'non' && root.querySelector('#affBody').value === 'Other';
    root.querySelectorAll('[data-aff]').forEach(el => { const show = el.dataset.aff === 'other' ? other : el.dataset.aff === on;
      el.hidden = !show; el.querySelector('input,select').disabled = !show; });
  };
  root.querySelectorAll('[name=aff],#affBody').forEach(el => el.addEventListener('change', paint));
  paint();
}

export function readAffiliation(root){
  const val = id => root.querySelector(id).value.trim();
  if ((root.querySelector('[name=aff]:checked') || {}).value !== 'non') return {affiliation: 'BG', affiliationOther: '', bgNumber: val('#bg')};
  const affiliation = val('#affBody');
  return {affiliation, affiliationOther: affiliation === 'Other' ? val('#affOther') : '', bgNumber: ''};
}
