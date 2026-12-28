// Recreational buttons (data-act="rec-…"). Screen state lives in recreational.js (UI); each action updates it and redraws.
import api from '../data.js';
import { modal, toast, esc, gbp } from '../ui.js';
import rec, { UI, BANDS, recPrint, recSheet, teachUrl } from './recreational.js';
import { openAt } from './rec-setup.js';
import { goLive, recCoachLink, qrSVG } from '../tools/rotation.js';
import { appLink } from '../config.js';
import { vatOn } from '../prices.js';

const redraw = () => { window.NGL_RENDER && window.NGL_RENDER(); window.scrollTo(0, 0); };
const go = hash => { if (location.hash === hash) redraw(); else location.hash = hash; };

export const REC = {
  'rec-grp'(b){ const i = +b.dataset.i; UI.group = UI.group.includes(i) ? (UI.group.length > 1 ? UI.group.filter(x => x !== i) : UI.group) : [...UI.group, i].sort(); rec.saveGroup(); window.NGL_RENDER(); },
  'rec-block'(b){ UI.block = +b.dataset.v; UI.pstep = 'app'; go(teachUrl('plan')); },
  'rec-piece'(b){ UI.piece = b.dataset.v; UI.pstep = 'setup'; redraw(); },
  'rec-pstep'(b){ UI.pstep = b.dataset.v; redraw(); },
  'rec-open'(b){ UI.block = +b.dataset.block; UI.piece = b.dataset.piece; UI.pstep = 'setup'; go(teachUrl('plan')); },
  'rec-warm-from'(b){ UI.block = +b.dataset.v; UI.wstep = 'show'; go(teachUrl('warmups')); },
  'rec-wblock'(b){ UI.block = +b.dataset.v; UI.wstep = 'show'; redraw(); },
  'rec-wstep'(b){ UI.wstep = b.dataset.v; redraw(); },
  'rec-book'(b){ UI.book = +b.dataset.v; window.NGL_RENDER(); },

  // Run your class
  'rec-run-set'(b){ const k = b.dataset.k, v = b.dataset.v; UI.run[k] = ['block', 'gi'].includes(k) ? +v : v; if (k === 'day') UI.run.cls = null; rec.saveRun(); window.NGL_RENDER(); },
  'rec-run-start'(){ UI.rstep = 'go'; UI.ri = 0; redraw(); },
  'rec-run-go'(b){ UI.ri = +b.dataset.v; redraw(); },
  'rec-run-next'(){ const n = document.querySelectorAll('.runprog .rpn').length; if (UI.ri >= n - 1) { UI.rstep = 'pick'; toast('Class finished. Well done!'); } else UI.ri++; redraw(); },
  'rec-run-exit'(){ UI.rstep = 'pick'; redraw(); },

  // Set up, the gym screen and the coach link
  'rec-setup'(b){ if (b.dataset.step) openAt(+b.dataset.step); go('#/programmes/recreational/teach/setup'); },
  'rec-golive'(){ goLive(location.hash); },
  async 'rec-share'(b){ b.disabled = true; try { await shareBox(); } catch (e) { console.error(e); toast('Couldn’t make the link just now. Check your connection and try again.', false); } b.disabled = false; },

  // Printing, photos, sharing
  'rec-print'(b){ recPrint(b.dataset.scope, b.dataset.arg); },
  'rec-sheet'(b){ recSheet(+b.dataset.level); },
  async 'rec-photo'(b){ const m = modal(`<img data-img="${esc(b.dataset.imgId)}" alt="Station set-up" style="width:100%;border-radius:12px"><div class="btn-row"><button class="btn" data-close>Close</button></div>`); await rec.hydrate(m); },
  async 'rec-copy'(b){ try { await navigator.clipboard.writeText(b.dataset.v); toast('Family link copied'); } catch (_) { toast('Press and hold the link to copy it.'); } }
};

// The coach link: copy it, show it as a QR code, or swap it for a new one (when a coach leaves, say)
async function shareBox(renew){
  const link = appLink(await recCoachLink(renew)), m = modal(`<h2>Share with your coaches</h2><p class="lead" style="margin-bottom:10px">This opens Run your class, the lesson plans and the class rotations on a coach’s own phone. They don’t need a login, and they can’t change anything.</p>
    <div id="coachQR" style="max-width:210px;margin:0 auto"></div><label class="field"><span>Coach link</span><input readonly id="coachLink" value="${esc(link)}"></label>
    <p style="font-size:14px;color:var(--muted);margin:0">For coaches only, not parents: it shows your full lesson plans. If a coach leaves, make a new link and the old one stops working.</p>
    <div class="btn-row"><button class="btn" data-copy>Copy link</button><button class="btn ghost" data-new>Make a new link</button><button class="btn ghost" data-close>Close</button></div>`);
  m.querySelector('#coachLink').addEventListener('focus', e => e.target.select());
  m.querySelector('[data-copy]').addEventListener('click', async () => { try { await navigator.clipboard.writeText(link); toast('Coach link copied'); } catch (_) { toast('Press and hold the link to copy it.', false); } });
  m.querySelector('[data-new]').addEventListener('click', async e => { if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = 'Tap again: the old link stops working'; return; }
    e.target.disabled = true; try { await shareBox(true); m.remove(); toast('New link made. Send it to your coaches.'); } catch (x) { console.error(x); e.target.disabled = false; toast('Couldn’t make a new link just now. Please try again.', false); } });
  try { m.querySelector('#coachQR').innerHTML = await qrSVG(link); } catch (e) { console.warn('QR code not made', e); }
}
// Station photos load after each screen is drawn
document.addEventListener('ngl:rendered', () => { const pg = document.getElementById('page'); if (pg && pg.querySelector('img[data-img]')) rec.hydrate(pg); });
