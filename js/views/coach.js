// The coach link: ?coach={clubId}.{code}. Run your class, the lesson plans, warm-ups and class rotations on a coach's own phone,
// with no login. It's made on the Recreational Overview (Share with your coaches) and only reads: the club's public rotation copy
// (rotaLive/{clubId}, the one the gym screen and families use) and NGL's published programme. A new link stops the old one.
import api, { MODE } from '../data.js';
import { esc } from '../ui.js';
import { BRAND } from '../config.js';
import rec from '../pathways/recreational.js';

const TITLES = {'': 'Run your class', plan: 'Lesson plan', warmups: 'Warm-ups', rotations: 'Class rotations'};
const P = {k: 'recreational', c: 'var(--rec)'};
const sorry = (t, p) => `<div class="card" style="max-width:560px;margin:24px auto;text-align:center"><h1>${t}</h1><p class="lead">${p}</p></div>`;

export async function showCoach(){
  const page = document.getElementById('page'), top = document.querySelector('.top'); document.body.classList.add('coach');
  const [id, code] = String(new URLSearchParams(location.search).get('coach') || '').split('.'); let club = null;
  try { club = id && code ? await api.coachClub(id, code) : null; }
  catch (e) { console.error(e); page.innerHTML = sorry('No connection', 'We couldn’t open your club’s classes just now. Check your internet connection and open the link again.'); return; }
  if (!club) { page.innerHTML = sorry('This link has been replaced', 'Ask your club for the new coach link. They’ll find it in the NGL app, under Recreational.'); return; }
  top.innerHTML = `<img src="${BRAND}ngl-logo-full.png" alt="NGL" style="height:40px"><div class="coach-club"><b>${esc(club.name)}</b><small>Recreational coaches</small></div>`;
  rec.setCoach(club);
  let seq = 0;
  const render = async () => {
    const mine = ++seq, sub = location.hash.replace(/^#\/coach\/?/, '').split('/')[0], tab = location.hash.startsWith('#/coach') && TITLES[sub] ? sub : '';
    let html; try { html = await rec.render(P, 'teach', tab); }
    catch (e) { console.error(e); html = sorry('That didn’t load', 'Check your internet connection and open the link again.'); }
    if (mine !== seq) return;
    page.innerHTML = `<h1 class="coach-h1">${TITLES[tab]}</h1>${html}`; document.title = TITLES[tab] + ' · ' + club.name;
    document.dispatchEvent(new CustomEvent('ngl:rendered'));
  };
  window.NGL_RENDER = render;
  window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
  if (MODE === 'demo') { const s = document.getElementById('sandbox'); s.hidden = false; s.textContent = 'Sample data'; }
  await render();
}
