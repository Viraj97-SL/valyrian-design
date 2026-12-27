/**
 * Streaming answer: an answer that arrives a few letters at a time, on paper that feeds up from a platen.
 * The line being written stays in one place, and the paper never moves under somebody who has scrolled up.
 *
 *   const answer = mount(element, { onContinue: (soFar, signal) => yourStream(soFar, signal) });
 *   answer.ask('How do I test it?');
 *   await answer.stream(signal => yourStream(signal));      // any async iterable of strings
 *
 * or feed it yourself: answer.append(chunk) ... answer.done(), answer.fail('The connection dropped.').
 * The text is markdown. It is turned into elements and text nodes only: no HTML from the model is ever read,
 * pictures are never fetched, and only http, https and mailto links become links.
 *
 * options: turns [{ question, answer }] already finished, onContinue(soFar, signal) for "Carry on", note (small print in the bar),
 *          stage (any CSS colour for the desk), label, stopLabel, carryOnLabel, jumpLabel, copyLabel
 * api:     ask, stream, append, done, fail, stop, carryOn, retract, clear, text, state, destroy
 * events:  streaming-answer:start, stop, continue, done, error, copy
 * Script that shows the rest of the piece is in md.js, tex.js, hl.js, render.js and say.js beside this file.
 */
import { createStream, parse } from './md.js';
import { renderer, MD_CSS } from './render.js';
import { announcer } from './say.js';
import { colour, ink } from './stage-option.js';

const file = name => new URL(name, import.meta.url).href;
const DEFAULTS = {
  turns: [], label: 'Conversation', stopLabel: 'Stop', carryOnLabel: 'Carry on', jumpLabel: 'Jump to the newest', copyLabel: 'Copy answer', note: '',
  writingLabel: 'Writing', waitingLabel: 'Waiting for the first words', stoppedLabel: 'Stopped. What arrived is kept.', doneLabel: 'Finished', failedLabel: 'The answer was cut off.',
};

const CSS = `
@font-face{font-family:vd-figtree;src:url(${file('./figtree.woff2')}) format('woff2');font-weight:300 900;font-display:swap}
@font-face{font-family:vd-mono;src:url(${file('./jetbrainsmono.woff2')}) format('woff2');font-weight:100 800;font-display:swap}
.sa{--md-font:vd-figtree,system-ui,sans-serif;--md-mono:vd-mono,ui-monospace,monospace;container-type:inline-size;position:relative;isolation:isolate;
  display:flex;flex-direction:column;height:100%;min-height:360px;background:var(--sa-desk,#d9cbb4);color:#1b1d21;font:17px/1.6 var(--md-font);text-align:left;overflow:hidden}
.sa *{box-sizing:border-box}
.sa::before{content:'';position:absolute;inset:0;z-index:-1;background:url(${file('./grain.webp')}) 0 0/384px;mix-blend-mode:soft-light;opacity:.55}
.sa-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.sa-column{display:flex;flex-direction:column;width:min(880px,100%);margin:0 auto;flex:1;min-height:0;padding:0 24px}
.sa-paper{position:relative;flex:1;min-height:0;margin:0 30px;display:flex;flex-direction:column;background:#fdfcf9;box-shadow:0 3px 8px rgb(30 25 18/.1),0 22px 44px -18px rgb(30 25 18/.35)}
.sa-scroll{flex:1;min-height:0;overflow-y:auto;overflow-anchor:none;overscroll-behavior:contain}
.sa-scroll:focus-visible{outline:3px solid #1b3f8b;outline-offset:-3px}
.sa-flow{display:flex;flex-direction:column;justify-content:flex-end;min-height:100%;padding:28px 56px 36px;gap:18px}
.sa-paper::after{content:'';position:absolute;inset:auto 0 0;height:26px;background:linear-gradient(transparent,rgb(40 30 15/.17));pointer-events:none}
.sa-q{align-self:flex-end;max-width:min(32em,92%);margin:0;padding:8px 13px;border-radius:10px 10px 3px 10px;background:#eceae3;font-size:.9em;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}
.sa-jump{position:absolute;left:50%;bottom:30px;translate:-50% 0;z-index:3}
.sa button.sa-b{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:40px;padding:4px 14px;border:1px solid #9c988e;border-radius:7px;background:#fdfcf9;color:#1b1d21;font:600 14px var(--md-font);cursor:pointer;white-space:nowrap}
.sa button.sa-main{background:#1d2026;border-color:#1d2026;color:#fbfaf6;box-shadow:0 2px 0 #000}
.sa button.sa-b:hover{border-color:#1d2026}
.sa button.sa-b:focus-visible{outline:2.5px solid #1b3f8b;outline-offset:2px}
.sa button[hidden]{display:none}
.sa kbd{font:600 11px/1 var(--md-mono);padding:3px 5px;border:1px solid #777b84;border-radius:4px}
.sa-platen{display:flex;height:74px;margin-top:-22px;position:relative;z-index:2;pointer-events:none}
.sa-platen i{background-size:100% 400%;background-position:0 0}
.sa-platen .l,.sa-platen .r{width:57px;flex:none}
.sa-platen .l{background-image:url(${file('./roller-l.webp')})}.sa-platen .m{flex:1;background-image:url(${file('./roller-m.webp')})}.sa-platen .r{background-image:url(${file('./roller-r.webp')})}
.sa-moving .sa-platen i{animation:sa-roll .24s steps(4,jump-none) infinite}
@keyframes sa-roll{to{background-position:0 100%}}
.sa-bar{display:flex;align-items:center;flex-wrap:wrap;gap:6px 12px;min-height:56px;margin:2px 30px 0;padding-bottom:8px;font-size:14px;color:var(--sa-ink,#1b1d21)}
.sa-state{font-weight:650}.sa-note{margin-right:auto}.sa-note:empty{display:block;width:0}
.sa-error{color:#1b1d21;background:#fbefeb;border:1px solid #a8432f;border-radius:6px;padding:8px 12px;font-size:.88em;margin:0}
.sa .md-caret{animation:sa-blink 1.05s steps(1) infinite}
.sa-moving .md-caret{animation:none}
@keyframes sa-blink{50%{opacity:0}}
@container (max-width:620px){
  .sa-column{padding:0 8px}.sa-paper{margin:0 10px}.sa-flow{padding:18px 16px 30px;font-size:16px}.sa-bar{margin:2px 8px 0}
  .sa-platen{height:48px;margin-top:-14px}.sa-platen .l,.sa-platen .r{width:37px}.sa .md-code pre{font-size:12px}.sa .sa-wide{display:none}
}
@media (pointer:coarse){.sa kbd{display:none}.sa button.sa-b,.sa .md-code button{min-height:44px}}
@media (prefers-reduced-motion:reduce){.sa .sa-platen i,.sa .md-caret{animation:none}}
${MD_CSS}`;

let styled = false;
const el = (tag, cls, attrs = {}, ...kids) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  for (const k in attrs) node.setAttribute(k, attrs[k]);
  node.append(...kids);
  return node;
};

export function mount(element, options = {}) {
  const o = { ...DEFAULTS, ...options };
  if (!styled || !document.getElementById('vd-sa-css')) { document.head.append(el('style', '', { id: 'vd-sa-css' }, CSS)); styled = true; }

  const flow = el('div', 'sa-flow');
  const scroll = el('div', 'sa-scroll', { tabindex: '0', role: 'region', 'aria-label': o.label }, flow);
  const jump = el('button', 'sa-b sa-main sa-jump', { type: 'button', hidden: '' }, `${o.jumpLabel} ↓`);
  const state = el('span', 'sa-state');
  const note = el('span', 'sa-note sa-wide', {}, o.note);
  const copy = el('button', 'sa-b', { type: 'button', hidden: '' }, o.copyLabel);
  const carry = el('button', 'sa-b sa-main', { type: 'button', hidden: '' }, o.carryOnLabel);
  const stopButton = el('button', 'sa-b sa-main', { type: 'button', hidden: '' }, `${o.stopLabel} `, el('kbd', '', { 'aria-hidden': 'true' }, 'Esc'));
  const said = el('div', 'sa-sr', { role: 'status', 'aria-live': 'polite' });
  const platen = el('div', 'sa-platen', { 'aria-hidden': 'true' }, el('i', 'l'), el('i', 'm'), el('i', 'r'));
  const root = el('div', 'sa', {}, el('div', 'sa-column', {}, el('div', 'sa-paper', {}, scroll, jump), platen, el('div', 'sa-bar', {}, state, note, copy, carry, stopButton)), said);
  if (colour(o.stage)) { root.style.setProperty('--sa-desk', o.stage); root.style.setProperty('--sa-ink', ink(colour(o.stage))); }
  element.append(root);

  const md = createStream(), voice = announcer();
  let pending = '';
  let turn = null, status = 'idle', frame = 0, follow = true, lastTop = 0, rollTimer = 0, sayTimer = 0, abort = null, run = 0, dead = false;

  const emit = (name, detail) => element.dispatchEvent(new CustomEvent(`streaming-answer:${name}`, { detail, bubbles: true }));
  const gap = () => scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight;
  const stick = () => { if (follow) { scroll.scrollTop = scroll.scrollHeight; lastTop = scroll.scrollTop; } jump.hidden = follow || gap() < 24; };

  let asked = null;
  function question(text) {
    asked = text ? el('p', 'sa-q', {}, el('span', 'sa-sr', {}, 'You asked: '), text) : null;
    if (asked) flow.append(asked);
  }
  function newTurn() {
    const body = el('div', 'md');
    const node = el('div', 'sa-a', {}, el('span', 'sa-sr', {}, 'Answer:'), body);
    flow.append(node);
    pending = ''; md.reset(); voice.reset();
    turn = { node, body, view: renderer(body), blocks: [], error: null, asked };
  }

  // however fast the pieces come, they are read once a frame
  function take() {
    if (!pending) return false;
    turn.blocks = md.append(pending);
    pending = '';
    return true;
  }
  function paint() {
    cancelAnimationFrame(frame); frame = 0;
    if (!turn) return;
    if (take()) speak(false);
    turn.view.update(turn.blocks, status === 'writing' || status === 'waiting');
    stick();
  }
  const soon = () => { if (!frame) frame = requestAnimationFrame(paint); };

  // whole sentences, and not more often than a voice can say them
  function speak(final) {
    if (!final && sayTimer) return;
    clearTimeout(sayTimer); sayTimer = 0;
    const words = turn ? voice.next(turn.blocks, final) : '';
    if (words) said.textContent = words;
    if (!final) sayTimer = setTimeout(() => { sayTimer = 0; if (status === 'writing') speak(false); }, 1500);
  }

  function set(next, instead) {
    status = next;
    const busy = next === 'writing' || next === 'waiting';
    const held = document.activeElement;
    stopButton.hidden = !busy;
    carry.hidden = !((next === 'stopped' || next === 'error') && o.onContinue);
    copy.hidden = busy || !md.text;
    state.textContent = { idle: '', waiting: o.waitingLabel, writing: o.writingLabel, stopped: o.stoppedLabel, done: o.doneLabel, error: o.failedLabel }[next];
    if (instead !== undefined) state.textContent = instead;
    root.setAttribute('data-state', next);
    if (turn) turn.body.setAttribute('aria-busy', String(busy));
    // the button under a finger or a cursor is leaving: hand focus to its neighbour, not to the top of the page
    if ((held === stopButton || held === carry) && held.hidden) (!carry.hidden ? carry : !stopButton.hidden ? stopButton : scroll).focus({ preventScroll: true });
  }

  function still() { clearTimeout(rollTimer); root.classList.remove('sa-moving'); }

  function append(chunk) {
    if (!chunk || (status !== 'writing' && status !== 'waiting')) return;
    if (status === 'waiting') set('writing');
    pending += chunk;
    root.classList.add('sa-moving');
    clearTimeout(rollTimer); rollTimer = setTimeout(still, 260);
    soon();
  }

  function finish(next, note) {
    if (status !== 'writing' && status !== 'waiting') return false;
    still();
    take();
    turn.blocks = md.end();   // nothing more is coming: show what was being held back
    set(next);
    paint(); speak(true);
    if (next !== 'done') said.textContent = `${said.textContent} ${note || state.textContent}`.trim();
    else said.textContent = `${said.textContent} ${o.doneLabel}.`.trim();
    return true;
  }
  const done = () => { if (finish('done')) emit('done', { text: md.text }); };
  function fail(message = o.failedLabel) {
    if (!finish('error', message)) return;
    turn.error = el('p', 'sa-error', { role: 'alert' }, message);
    turn.node.append(turn.error); stick();
    emit('error', { text: md.text, message });
  }
  function stop() {
    if (status !== 'writing' && status !== 'waiting') return;
    run++; abort?.abort(); abort = null;
    finish('stopped');
    emit('stop', { text: md.text });
  }

  /** Reads an async iterable of strings (or a function that makes one from an AbortSignal) into the answer. */
  async function read(source) {
    const mine = ++run;
    abort?.abort();
    abort = new AbortController();
    const { signal } = abort;
    try {
      const chunks = await (typeof source === 'function' ? source(signal) : source);
      for await (const chunk of chunks) {
        if (mine !== run || dead) return;
        append(chunk);
      }
      if (mine === run && !dead) done();
    } catch (error) {
      if (mine !== run || dead || signal.aborted) return;
      console.error(error);
      fail();
    }
  }

  function ask(text) {
    stop();
    question(text);
    newTurn();
    follow = true;
    set('waiting');
    paint();
    emit('start', { question: text });
  }

  function stream(source) {
    if (status !== 'waiting' && status !== 'writing') ask('');
    return read(source);
  }

  function carryOn() {
    if ((status !== 'stopped' && status !== 'error') || !o.onContinue) return;
    turn.error?.remove(); turn.error = null;
    set('writing');
    paint();
    emit('continue', { text: md.text });
    return read(signal => o.onContinue(md.text, signal));
  }

  function clear() {
    run++; abort?.abort(); abort = null; still();
    pending = ''; md.reset(); voice.reset(); flow.textContent = ''; said.textContent = ''; turn = null; follow = true;
    set('idle');
  }

  /** Takes the last question and its answer off the paper, for an edited message that replaces them. */
  function retract() {
    stop();
    if (!turn) return;
    turn.node.remove(); turn.asked?.remove();
    md.reset(); voice.reset(); turn = null; follow = true;
    set('idle'); stick();
  }

  async function toClipboard(button, text) {
    const label = button.textContent;
    try { await navigator.clipboard.writeText(text); button.textContent = 'Copied'; said.textContent = 'Copied.'; }
    catch { button.textContent = 'Could not copy'; said.textContent = 'Could not copy.'; }
    emit('copy', { text });
    setTimeout(() => { button.textContent = label; }, 1600);
  }

  stopButton.addEventListener('click', stop);
  carry.addEventListener('click', carryOn);
  copy.addEventListener('click', () => toClipboard(copy, md.text + pending));
  jump.addEventListener('click', () => { follow = true; stick(); scroll.focus({ preventScroll: true }); });
  flow.addEventListener('click', e => {
    const button = e.target.closest?.('button[data-copy]');
    if (button) toClipboard(button, button.closest('figure').querySelector('pre').textContent);
  });
  root.addEventListener('keydown', e => { if (e.key === 'Escape' && (status === 'writing' || status === 'waiting')) { e.preventDefault(); stop(); } });
  // the reader goes up: let go. Back at the foot: follow again.
  scroll.addEventListener('wheel', e => { if (e.deltaY < 0 && scroll.scrollHeight > scroll.clientHeight) follow = false; }, { passive: true });
  scroll.addEventListener('scroll', () => {
    const up = scroll.scrollTop < lastTop - 1;
    lastTop = scroll.scrollTop;
    if (gap() < 4) follow = true; else if (up) follow = false;
    jump.hidden = follow || gap() < 24;
  }, { passive: true });
  const watch = new ResizeObserver(stick);
  watch.observe(scroll);

  for (const t of o.turns) {
    question(t.question);
    if (!t.answer) continue;
    newTurn();
    renderer(turn.body).update(parse(t.answer));
    md.append(t.answer);
  }
  set(md.text ? 'done' : 'idle', '');
  stick();

  return {
    ask, stream, append, done, fail, stop, carryOn, retract, clear,
    get text() { return md.text + pending; },
    get state() { return status; },
    destroy() {
      dead = true; run++; abort?.abort();
      cancelAnimationFrame(frame); clearTimeout(rollTimer); clearTimeout(sayTimer); watch.disconnect();
      root.remove();
    },
  };
}
