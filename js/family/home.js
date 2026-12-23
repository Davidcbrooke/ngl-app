// The family app's Home: welcomes parents, explains what they can see and why, and opens each programme with its club code.
// Shown first to every family (js/views/family.js): #/family/home. Only promises what each programme's family side really has.
import { esc } from '../ui.js';

const I = d => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONS = {
  learn: I('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  link: I('<circle cx="5" cy="12" r="3"/><circle cx="19" cy="5" r="3"/><circle cx="19" cy="19" r="3"/><path d="M7.7 10.7l8.6-4.4M7.7 13.3l8.6 4.4"/>'),
  book: I('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5"/><path d="m9 9 2 2 4-4"/>'),
  cup: I('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3a3 3 0 0 1-3 4M7 5H4a3 3 0 0 0 3 4"/>')
};
const CAN = [
  ['learn', 'See what they’re learning', 'Follow your club’s programme as the term goes on, so you know what your child is practising in class.'],
  ['link', 'See how it all connects', 'The skills they practise in class are the skills they’re tested on, and they lead on to the optional competitions.'],
  ['book', 'Keep their progress safe', 'In Recreational and General League you can record every level or skill, so you still have it if the book goes missing.'],
  ['cup', 'Find dates and results', 'Competition and Graduation dates where your programme has them. General League adds results, the National League Table and how gymnasts qualify for the National Finals.']
];
const STEPS = [['In class', 'New skills'], ['Testing weeks', 'Show what they can do'], ['Award book', 'Record it'], ['Competitions', 'Only if they want to']];
export const INSIDE = {
  preschool: 'The theme of the week, the passport skills they’re working on, and how far round the world they’ve travelled with Somi & Flic.',
  schools: 'The routines for Levels 1 to 6 to practise at home, and your club’s Graduation dates.',
  recreational: 'What they’re working on this fortnight, their award book progress and level assessment, and the optional competitions.',
  general: 'Their Skills Book to fill in, the Training League, results, the National League Table and the Road to the National Finals.'
};

// list = the family's codes on this phone; P = PROGRAMMES in pathway order
export default function home(list, P){
  const any = list.length > 0;
  const progs = `<h2>${any ? 'Your programmes' : 'What’s inside each programme'}</h2><p class="muted fh-sub">Your club gives you a code for each one.</p>
    <div class="fh-progs">${Object.entries(P).map(([k, p]) => { const mine = list.find(x => x.programme === k);
      return `<a class="fh-prog" href="#/family/${k}" style="--c:${p.c};--f:${p.fg}"><span class="fh-band">${esc(p.n)}</span><span class="fh-in">${INSIDE[k]}</span>
        <b class="fh-go ${mine ? 'open' : ''}">${mine ? 'Open' : 'Enter your club’s code'}</b></a>`; }).join('')}</div>`;
  const why = `<h2>What you can do here</h2><div class="fh-can">${CAN.map(([i, t, d]) => `<div class="fh-card"><span class="fh-ic">${ICONS[i]}</span><div><h3>${t}</h3><p>${d}</p></div></div>`).join('')}</div>
    <section class="fh-why"><h2>Why we built it</h2><p>We want you to see the plan behind your child’s classes: what they’re learning now, what it leads to, and how far they’ve come.</p>
      <ol class="fh-steps">${STEPS.map(([a, b]) => `<li><b>${a}</b><small>${b}</small></li>`).join('')}</ol></section>
    <p class="muted fh-note">Anything you record is saved on this phone or computer only. NGL never sees it.</p>`;
  return `<div class="fh"><section class="fh-hero"><p class="fh-eye">The NGL family app</p><h1>${any ? 'Welcome back' : 'Welcome'}</h1>
      <p>${any ? 'Choose a programme to see what your child is working on.' : 'See what your child is learning at gymnastics, how it connects, and how far they’ve come.'}</p>
      ${any ? '' : `<form id="pf" class="fh-form"><label for="pcode">Enter the code your club gave you</label><div><input id="pcode" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="e.g. CLUB-7K4P" required><button class="btn">Open</button></div><p class="err" id="perr" role="alert"></p></form>
      <small>No code yet? Ask your gymnast’s club.</small>`}</section>
    ${any ? progs + why : why + progs}</div>`;
}
