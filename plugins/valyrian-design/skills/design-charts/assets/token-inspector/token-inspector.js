// Token inspector: each token a piece of type on a compositor's stone.
import { chart, el, num, pct, grain } from '../_ml-shared/ui.js';

const font = (f) => new URL(f, import.meta.url).href;
const shown = (t) => t.replace(/\n/g, '↵').replace(/^ /, '·').trim() || '·';
const known = (t) => Number.isFinite(t.p) && t.p > 0 && t.p <= 1;

/** Surprisal in bits per token and the perplexity of the sequence. Tokens without a probability are left out. */
export function sequenceStats(tokens) {
  const p = tokens.filter(known).map((t) => t.p);
  if (!p.length) return null;
  const meanLog = p.reduce((a, v) => a + Math.log(v), 0) / p.length;
  let least = -1;
  tokens.forEach((t, i) => { if (known(t) && (least < 0 || t.p < tokens[least].p)) least = i; });
  return { n: p.length, perplexity: Math.exp(-meanLog), bits: -meanLog / Math.LN2, least };
}

export function tokenFinding(tokens) {
  const s = sequenceStats(tokens);
  if (!s) return 'No token has a probability, so there is nothing to judge.';
  const t = tokens[s.least];
  const other = [...(t.alternatives ?? [])].sort((a, b) => b.p - a.p)[0];
  if (t.p >= 0.5) return `The model was never in much doubt: its least likely token, “${t.text.trim()}”, still had ${pct(t.p)}.`;
  const near = other ? `, where “${other.text.trim()}” had ${pct(other.p)}` : '';
  return `The model was least sure at “${t.text.trim() || shown(t.text)}”: ${t.p < 0.005 ? 'under 1%' : pct(t.p)}${near}.`;
}

const css = `
.mlc-tok{--stone:#cfd2d1;--ink:#17191b;--mute:#41474b;--rule:rgba(23,25,27,.18);--slug:#dfe1df;--edge:#767b7a;--fill:#d9a548;--emboss:rgba(255,255,255,.55);--focus:#8e3b10;
 color:var(--ink);background:var(--grain),radial-gradient(120% 100% at 8% 0%,#e3e5e4,#cbcecd 55%,#b4b8b8);padding:clamp(1rem,3vw,2rem) clamp(.8rem,3vw,2.2rem) clamp(.8rem,2vw,1.4rem);border-radius:8px;box-shadow:inset 0 1px 0 #fff,inset 0 -3px 0 rgba(0,0,0,.18),20px 28px 46px -20px rgba(0,0,0,.6);font-family:'Onest ML',system-ui,sans-serif}
.mlc-tok[data-theme=dark]{--stone:#26292b;--ink:#eceeee;--mute:#b4babd;--rule:rgba(236,238,238,.14);--slug:#454b4f;--edge:#0e1011;--fill:#7d5316;--emboss:rgba(0,0,0,.6);--focus:#ffc46b;background:var(--grain),radial-gradient(120% 100% at 8% 0%,#33373a,#26292b 55%,#1a1c1e);box-shadow:inset 0 1px 0 rgba(255,255,255,.12),20px 28px 46px -20px #000}
.mlc-tok .kicker{font-size:.85rem;font-weight:600;color:var(--mute)}
.mlc-tok .finding{font-size:clamp(1.3rem,.9rem + 1.5vw,1.95rem);font-weight:700;line-height:1.16;letter-spacing:-.015em;margin:.25rem 0 .35rem;max-width:34em}
.mlc-tok .sub{font-size:.92rem;color:var(--mute);max-width:62em}
.mlc-tok .prompt{margin:.9rem 0 0;font:400 .9rem/1.5 'Mono ML',ui-monospace,monospace;color:var(--mute);border-left:3px solid var(--edge);padding-left:.7rem}
.mlc-tok .tools{display:flex;flex-wrap:wrap;gap:.35rem;margin:.8rem 0}
.mlc-tok .tools button{font:600 .85rem 'Onest ML',system-ui,sans-serif;color:var(--ink);background:var(--slug);border:1px solid var(--edge);border-radius:5px;min-height:32px;padding:.2rem .8rem;cursor:pointer;box-shadow:0 2px 0 var(--edge)}
.mlc-tok .tools button[aria-pressed=true]{background:var(--ink);color:var(--stone);box-shadow:none;transform:translateY(2px)}
.mlc-tok .galley{display:flex;flex-wrap:wrap;gap:12px 4px;align-content:flex-start;padding:clamp(.7rem,2vw,1.3rem) clamp(.5rem,1.6vw,1.1rem);border-radius:5px;background:var(--grain2),linear-gradient(168deg,#6e4a2c,#4a2f1b 45%,#5b3b22);box-shadow:inset 0 4px 12px rgba(0,0,0,.65),inset 0 -1px 0 rgba(255,230,200,.25),0 1px 0 rgba(255,255,255,.8),0 0 0 5px #7b5635,0 0 0 6px #3b2413,0 8px 14px 2px rgba(0,0,0,.3);margin:0 6px}
.mlc-tok .slug::after{content:'';position:absolute;inset:0;pointer-events:none;background:linear-gradient(115deg,rgba(255,255,255,.34),rgba(255,255,255,0) 38%,rgba(0,0,0,.14));}
.mlc-tok .slug{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:2px;min-width:3.1rem;padding:.55rem .55rem .25rem;border:0;border-radius:3px;background:var(--slug);color:var(--ink);cursor:pointer;overflow:hidden;box-shadow:inset 0 1px 0 rgba(255,255,255,.7),inset -1px 0 0 rgba(0,0,0,.25),0 4px 0 var(--edge),0 8px 9px -1px rgba(0,0,0,.6);text-shadow:0 1px 0 var(--emboss);font:500 clamp(1.05rem,.9rem + .7vw,1.45rem)/1.2 'Mono ML',ui-monospace,monospace}
.mlc-tok .slug i{position:absolute;inset:auto 0 0;background:var(--fill);height:var(--h)}
.mlc-tok .slug b,.mlc-tok .slug small{position:relative;font-weight:inherit;white-space:pre}
.mlc-tok .slug small{font:600 .8rem 'Onest ML',system-ui,sans-serif}
.mlc-tok .slug[aria-pressed=true]{outline:3px solid #fff3d6;outline-offset:2px}
.mlc-tok .slug:focus-visible{outline:3px solid #ffd27a;outline-offset:3px}
.mlc-tok .slug.ahead{filter:brightness(.55) saturate(.5)}
.mlc-tok .detail{display:grid;grid-template-columns:minmax(0,22rem) minmax(0,1fr);gap:1rem 2rem;margin-top:1.6rem;border-top:2px solid var(--rule);padding-top:1rem}
.mlc-tok.narrow .detail{grid-template-columns:minmax(0,1fr)}
.mlc-tok .bar{display:grid;grid-template-columns:7.5rem 1fr 3rem;gap:.6rem;align-items:center;font:500 .9rem 'Mono ML',ui-monospace,monospace;margin:.35rem 0}
.mlc-tok .bar span:nth-child(2){height:14px;background:linear-gradient(var(--ink),var(--ink)) 0/var(--w) 100% no-repeat,var(--rule);border-radius:2px}
.mlc-tok .bar.chosen{font-weight:700}
.mlc-tok .bar span:last-child{text-align:right}
.mlc-tok .facts{font-size:.92rem;line-height:1.6}
.mlc-tok[data-plain] .galley{background:transparent;box-shadow:0 0 0 1px var(--rule);margin:0}
.mlc-tok[data-plain] .slug{text-shadow:none;box-shadow:0 0 0 1px var(--edge)}
.mlc-tok[data-plain] .slug::after{display:none}
.mlc-tok[data-plain] .slug[aria-pressed=true]{outline-color:var(--ink)}
.mlc-tok .note{font-size:.82rem;max-width:64em}
.mlc-tok .foot{margin-top:1rem}
`;

function draw(ctx) {
  const { plot, width, data, options, root } = ctx;
  const { tokens } = data;
  const s = sequenceStats(tokens);
  const heads = data.heads ?? [];
  const head = heads.find((h) => h.name === options.head) ?? null;
  const selected = Number.isInteger(options.selected) && tokens[options.selected] ? options.selected : s?.least >= 0 ? s.least : 0;
  root.classList.toggle('narrow', width < 620);
  ctx.say(tokenFinding(tokens), head
    ? `How much the chosen token looked back at each earlier one, in ${head.name}. Taller fill is more weight.`
    : 'The fill in each block is the probability the model gave that token. Low blocks are where it hesitated. Choose one to see what else it might have written.');

  const weights = head?.weights?.[selected] ?? [];
  const most = Math.max(1e-9, ...weights);
  const send = (patch) => root.dispatchEvent(new CustomEvent('pick', { detail: patch }));
  const slugs = tokens.map((t, i) => {
    const value = head ? weights[i] : known(t) ? t.p : null;
    const figure = value === undefined || value === null ? (head ? ' ' : '?') : pct(value);
    const fill = Number.isFinite(value) ? (head ? value / most : value) : 0;
    return el('button', {
      type: 'button', class: `slug${head && i > selected ? ' ahead' : ''}`, 'data-key': `t${i}`, tabindex: i === selected ? 0 : -1, 'aria-pressed': String(i === selected),
      'aria-label': `Token ${i + 1}, ${shown(t.text)}${Number.isFinite(value) ? `, ${head ? 'attention weight' : 'probability'} ${pct(value)}` : ''}`,
      onclick: () => send({ selected: i }),
    }, el('i', { style: `--h:${Math.round(fill * 100)}%`, 'aria-hidden': 'true' }), el('b', {}, shown(t.text)), el('small', {}, figure));
  });
  const galley = el('div', { class: 'galley', role: 'group', 'aria-label': 'Tokens in order. Arrow keys move between them.' }, slugs);
  galley.addEventListener('keydown', (e) => {
    const move = { ArrowLeft: -1, ArrowRight: 1, Home: -tokens.length, End: tokens.length }[e.key];
    if (move === undefined) return;
    e.preventDefault();
    const next = Math.max(0, Math.min(tokens.length - 1, selected + move));
    send({ selected: next });
    root.querySelector(`[data-key=t${next}]`)?.focus();
  });

  const t = tokens[selected];
  const options_ = [{ text: t.text, p: t.p, chosen: true }, ...(t.alternatives ?? [])].filter(known).sort((a, b) => b.p - a.p);
  const rest = 1 - options_.reduce((a, o) => a + o.p, 0);
  const bar = (name, p, chosen) => el('div', { class: `bar${chosen ? ' chosen' : ''}` }, el('span', {}, name), el('span', { style: `--w:${Math.max(0, Math.min(100, p * 100))}%` }), el('span', {}, pct(p)));
  const detail = el('div', { class: 'detail', 'aria-live': 'polite' },
    el('div', {}, el('strong', {}, `Token ${selected + 1}: what was in the running`), options_.length
      ? [options_.map((o) => bar(`${shown(o.text)}${o.chosen ? ' ✓' : ''}`, o.p, o.chosen)), rest > 0.005 ? bar('all others', rest) : null]
      : el('p', {}, 'No probabilities were recorded for this token.')),
    el('div', { class: 'facts' },
      known(t) ? el('p', {}, `Surprisal ${num(-Math.log2(t.p), 2)} bits: ${t.p >= 0.5 ? 'expected' : 'a real choice between candidates'}.`) : null,
      s ? el('p', {}, `Whole reply: perplexity ${num(s.perplexity, 2)} over ${num(s.n)} tokens. 1 would mean no doubt at all.`) : null));

  const tools = heads.length ? el('div', { class: 'tools', role: 'group', 'aria-label': 'What the fill shows' },
    [null, ...heads].map((h, i) => el('button', { type: 'button', 'data-key': `h${i}`, 'aria-pressed': String(h === head), onclick: () => send({ head: h?.name ?? null }) }, h ? h.name : 'Probability'))) : null;
  plot.append(data.prompt ? el('p', { class: 'prompt' }, data.prompt) : '', tools ?? '', el('div', { style: tools ? '' : 'margin-top:1rem' }, galley), detail);

  ctx.table(['#', 'Token', 'Probability', 'Next best'], tokens.map((q, i) => {
    const other = [...(q.alternatives ?? [])].sort((a, b) => b.p - a.p)[0];
    return [num(i + 1), shown(q.text), known(q) ? pct(q.p, 1) : 'none', other ? `${shown(other.text)} ${pct(other.p, 1)}` : 'none'];
  }));
}

/** mount(element, {data: {tokens: [{text, p, alternatives}], heads: [{name, weights}], prompt}, theme, selected, head, error}) */
export function mount(element, options = {}) {
  const handle = chart(element, {
    id: 'tok',
    css,
    label: 'Token inspector',
    fontList: [['Mono ML', font('jetbrainsmono.woff2'), { weight: '100 800' }], ['Onest ML', font('onest.woff2'), { weight: '100 900' }]],
    isEmpty: (d) => !d.tokens?.length,
    draw,
    plain: { fg: ['ink', 'mute', 'focus'], surface: ['stone'], tint: { slug: 0.07, edge: 0.55 } },
  }, options);
  handle.element.style.setProperty('--grain', grain(83, 0.07, 220, 2));
  handle.element.style.setProperty('--grain2', grain(84, 0.12, 240, 60));
  handle.element.addEventListener('pick', (e) => handle.update(e.detail));
  return handle;
}
