/**
 * Approve before it acts: what an agent wants to change, old and new, and a brass bar between that and the decision.
 * The bar lifts only when the change is allowed and the server has said so. Silence means refused.
 */
import { h, font, setup } from './ai-kit.js';
import { expiry, clock, staleChanges, may, payload } from './gate-state.js';
export * from './gate-state.js';

const url = (f) => new URL(f, import.meta.url).href;
const TAG = { waiting: 'Nothing has changed yet', sending: 'Sending your answer', allowed: 'Allowed', refused: 'Refused. Nothing will change', expired: 'Expired, so refused', stale: 'Held: the data has changed', failed: 'No answer from the server' };

const CSS = `
:host{--ui:'AK Hanken',system-ui,sans-serif;--mono:'AK JetBrains',ui-monospace,monospace;--ink:#241d17;--soft:#645647;--stage:#c49a78;--paper:#fbf7f0;--line:#e4dacb;--new:#1f5c38;--bad:#96281b;font-size:15px}
.gate{max-width:780px;margin:0 auto;outline-offset:4px}
.top{padding:24px clamp(18px,5cqi,34px) 20px}
.who{display:flex;justify-content:space-between;gap:12px;font-size:13px;color:var(--soft);margin-bottom:8px;flex-wrap:wrap}
h2{font-size:clamp(20px,4cqi,24px);font-weight:700;overflow-wrap:anywhere}
.who span{min-width:0;overflow-wrap:anywhere}
.why{color:var(--soft);margin-top:6px;max-width:60ch;overflow-wrap:anywhere}
.table{margin-top:18px;max-height:340px;overflow:auto}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
th{position:sticky;top:0;background:var(--paper);font-size:12px;text-align:left;color:var(--soft);font-weight:600;padding:0 10px 6px 0;border-bottom:1px solid #cfc3b0}
td{padding:10px 10px 10px 0;border-bottom:1px solid var(--line);vertical-align:baseline;overflow-wrap:break-word}
th:last-child,td:last-child{padding-right:0;text-align:right}
.ref{font:500 13px var(--mono)}
.num{text-align:right}
del{color:var(--soft);text-decoration-thickness:1px}
ins{text-decoration:none;font-weight:750;color:var(--new);background:#e2efdf;padding:2px 6px;border-radius:3px;margin-left:8px;display:inline-block}
tr.moved ins{background:none;color:var(--soft);font-weight:500;text-decoration:line-through}
tr.moved td{background:#fbeadc}
.mail{margin-top:18px;border:1px solid #d9cdb9;border-radius:6px;background:#fffdf8;padding:12px 16px;font-size:14px;overflow-wrap:anywhere}
.mh{display:flex;justify-content:space-between;gap:10px;margin-bottom:6px;flex-wrap:wrap}
.flag{display:inline-flex;gap:6px;align-items:center;font-size:12.5px;font-weight:700;color:var(--bad)}
.mail dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:0 12px}.mail dt{color:var(--soft)}
.mail .body{margin-top:8px;border-top:1px solid var(--line);padding-top:8px;white-space:pre-wrap;max-height:180px;overflow:auto}
details{margin:14px 0 10px;font-size:13px}
summary{cursor:pointer;font-weight:700;text-decoration:underline;text-underline-offset:3px;min-height:28px}
pre{font:450 12px/1.6 var(--mono);white-space:pre-wrap;overflow-wrap:anywhere;background:#efe8db;padding:10px 12px;border-radius:6px;margin-top:6px;max-height:240px;overflow:auto}
.bar{position:relative;height:54px;margin:0 clamp(-30px,-3cqi,-8px);z-index:2;pointer-events:none}
.arm{position:absolute;left:36px;right:0;top:5px;height:46px;transform-origin:0 50%;transition:transform .9s cubic-bezier(.34,1.3,.5,1),filter .4s}
.rod{position:absolute;inset:0;background:url(ROD) center/100% 100%}
.arm span{position:absolute;left:calc(50% - 18px);top:50%;transform:translate(-50%,-50%);background:linear-gradient(#f3e3bd,#dcc491);color:#33240c;font:700 12.5px var(--ui);padding:5px 16px;border-radius:3px;box-shadow:0 0 0 1px #8d6c30,0 4px 6px -2px rgba(50,30,8,.5),inset 0 1px 0 #fff6dc;white-space:nowrap}
.piv{position:absolute;left:-2px;top:-9px;width:76px;height:76px}
.stop{position:absolute;right:4px;top:-2px;width:58px;height:58px}
[data-state=allowed] .arm{transform:rotate(var(--lift,-3deg))}
[data-state=allowed] .arm span{background:linear-gradient(#e3f0dc,#c4dcb8);color:#143d22;box-shadow:0 0 0 1px #4d7a55,0 4px 6px -2px rgba(20,50,20,.4)}
[data-state=refused] .bar,[data-state=expired] .bar{filter:saturate(.12) brightness(.8)}
[data-state=refused] .arm span,[data-state=expired] .arm span{background:#e8e4dc;color:#1d1a16}
.under{padding:14px clamp(18px,5cqi,34px) 22px;background:#f0e9dd;border-radius:0 0 4px 4px}
.expiry{display:flex;justify-content:space-between;align-items:center;gap:6px 12px;font-size:13.5px;margin-bottom:6px;flex-wrap:wrap}
.expiry b{font:600 14px var(--mono)}
.fuse{height:6px;border-radius:3px;background:#d9cebc;box-shadow:inset 0 1px 2px rgba(60,40,20,.35);margin-bottom:16px;overflow:hidden}
.fuse i{display:block;height:100%;background:var(--ink)}
.fuse.low i{background:var(--bad)}
.acts{display:grid;grid-template-columns:1.15fr 1fr 1fr;gap:10px}
.acts .btn{min-height:46px;font-size:14.5px;white-space:normal}
.acts .btn kbd{margin-left:auto}
.scope{margin-top:12px;font-size:13px;color:var(--soft);overflow-wrap:anywhere}
.scope b{color:var(--ink)}
.panel{margin-top:14px;border:1px solid #cdbfa8;background:#fbf7f0;border-radius:8px;padding:14px 16px}
.panel h3{font-size:14px;margin-bottom:8px;overflow-wrap:anywhere}
.panel .row{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
textarea{width:100%;min-height:72px;resize:vertical;border:1px solid #9c8d75;border-radius:6px;background:#fff;padding:8px 10px;font-size:15px}
.chips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}
.chips .btn{min-height:30px;font-weight:500;white-space:normal}
.result{font-size:15px;font-weight:600;overflow-wrap:anywhere}
.result p{font-weight:400;color:var(--soft);margin-top:4px}
.result .row{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
.empty{padding:40px 24px;text-align:center;color:var(--soft);max-width:780px;margin:0 auto}
@container (max-width:600px){
  .table table,.table tbody,.table tr,.table td{display:block}.table thead{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
  .table tr{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));padding:9px 0;border-bottom:1px solid var(--line);column-gap:10px}
  .table td{border:0;padding:1px 0;min-width:0;overflow-wrap:anywhere}.table td.ref,.table td.about{grid-row:1}.table td.about{text-align:right}.table td.num{text-align:left}.table td.value{grid-column:-2/-1;text-align:right}
  ins{margin-left:6px}
  .table{max-height:420px}.table tr.moved{background:#fbeadc}.table tr.moved td{background:none}
  .piv{width:60px;height:60px;top:0}.stop{width:46px;height:46px;top:4px}.arm{left:28px}
  .acts{grid-template-columns:minmax(0,1fr)}.acts .btn kbd{display:none}
}
`;

export function mount(element, options = {}) {
  font('AK Hanken', url('./hankengrotesk.woff2'), '100 900');
  font('AK JetBrains', url('./jetbrainsmono.woff2'), '100 800');
  const ui = setup(element, 'approval-gate', CSS.replace('url(ROD)', `url("${url('./bar.webp')}")`), options);
  let request = null, state = 'waiting', current = {}, stale = [], ends = null, message = '', panel = null, sent = null, timer = 0, announced = 0, run = 0;

  const who = h('div', { class: 'who' }), title = h('h2', { id: 'title' }), why = h('p', { class: 'why' });
  const table = h('div', { class: 'table' }), mails = h('div'), calls = h('details');
  const tag = h('span');
  const bar = h('div', { class: 'bar' }, h('div', { class: 'arm' }, h('div', { class: 'rod' }), tag), h('img', { class: 'piv', src: url('./pivot.webp'), alt: '' }), h('img', { class: 'stop', src: url('./pin.webp'), alt: '' }));
  const timeLine = h('div', { class: 'expiry' }), fuseFill = h('i'), fuse = h('div', { class: 'fuse', 'aria-hidden': 'true' }, fuseFill), body = h('div');
  const left = h('b');
  const under = h('div', { class: 'under' }, timeLine, fuse, body);
  const card = h('section', { class: 'gate paper', tabindex: 0, role: 'group', 'aria-labelledby': 'title', onkeydown: keys }, h('div', { class: 'top' }, who, title, why, table, mails, calls), bar, under);
  const empty = h('p', { class: 'empty paper' }, 'Nothing is waiting for your approval.');
  ui.stage.append(card, empty);

  function renderTop() {
    const changes = request.changes ?? [], cols = request.columns ?? {};
    who.replaceChildren(h('span', null, `${request.actor ?? 'The assistant'} is waiting for you`), h('span', { class: 'sample' }, request.label ?? ''));
    title.textContent = request.title ?? 'Approve this change';
    why.textContent = request.reason ? `“${request.reason}”` : ''; why.hidden = !request.reason;
    const has = (k) => changes.some((c) => c[k] !== undefined);
    const moved = new Map(stale.map((c) => [c.id, c]));
    const fields = [...new Set(changes.map((c) => c.field))];
    table.hidden = !changes.length;
    table.replaceChildren(h('table', null, h('caption', { class: 'sr' }, 'Records that will change'),
      h('thead', null, h('tr', null, h('th', { scope: 'col' }, cols.ref ?? 'Record'), has('about') ? h('th', { scope: 'col' }, cols.about ?? 'What') : null, has('note') ? h('th', { scope: 'col', class: 'num' }, cols.note ?? 'Detail') : null, h('th', { scope: 'col' }, fields.length === 1 ? (fields[0] ?? 'Change') : 'Change'))),
      h('tbody', null, changes.map((c) => h('tr', { class: moved.has(c.id) ? 'moved' : null },
        h('td', { class: 'ref' }, c.ref ?? c.id), has('about') ? h('td', { class: 'about' }, c.about ?? '') : null, has('note') ? h('td', { class: 'num' }, c.note ?? '') : null,
        h('td', { class: 'value' }, fields.length > 1 && c.field ? `${c.field}: ` : '', h('del', null, h('span', { class: 'sr' }, 'from '), String(c.before ?? 'nothing')), h('ins', null, h('span', { class: 'sr' }, ' to '), String(c.after ?? 'nothing'))))))));
    const messages = request.messages ?? [];
    mails.replaceChildren(...messages.map((m) => h('div', { class: 'mail' },
      h('div', { class: 'mh' }, h('b', null, messages.length === 1 ? 'One message will be sent' : `Message ${messages.indexOf(m) + 1} of ${messages.length}`), h('span', { class: 'flag' }, '⚠ Cannot be unsent')),
      h('dl', null, h('dt', null, 'To'), h('dd', null, [].concat(m.to).join(', ')), m.subject ? [h('dt', null, 'Subject'), h('dd', null, m.subject)] : null), h('p', { class: 'body', tabindex: 0 }, m.body ?? ''))));
    const list = request.calls ?? [];
    calls.hidden = !list.length;
    calls.replaceChildren(h('summary', null, `Show the exact ${list.length === 1 ? 'call' : `${list.length} calls`}`), h('pre', { tabindex: 0 }, list.map((c) => `${c.tool}(${JSON.stringify(c.arguments ?? {}, null, 2)})`).join('\n\n')));
  }

  function tick() {
    if (!ends) return;
    const now = Date.now(), ms = ends.at - now;
    if (ms <= 0 && may(state, 'allow_once')) return expire();
    if (ms <= 0 && state === 'stale') return expire();
    left.textContent = clock(ms);
    const share = Math.max(0, Math.min(1, ms / Math.max(1, ends.at - ends.from)));
    fuseFill.style.width = `${share * 100}%`;
    fuse.classList.toggle('low', ms < 60000);
    for (const mark of [60, 10]) if (ms <= mark * 1000 && ms > (mark - 2) * 1000 && announced !== mark) { announced = mark; ui.say(`${mark} seconds left before this is refused.`); }
  }
  function expire() {
    state = 'expired'; panel = null;
    render();
    ui.say('Expired. The request is refused.');
    ui.emit('expired', { id: request.id, version: request.version });
  }

  function render(focus) {
    card.dataset.state = state;
    // The far end rises by the same height whatever the width, so it never crosses what is written above.
    bar.style.setProperty('--lift', `${-Math.atan2(34, bar.clientWidth || 700)}rad`);
    tag.textContent = TAG[state];
    const open = may(state, 'refuse');
    timeLine.hidden = fuse.hidden = !ends || !open;
    if (ends && open) {
      timeLine.replaceChildren(h('span', null, 'If you do nothing, it is refused.'), h('span', null, 'Expires in ', left, options.extend ? [' · ', h('button', { class: 'btn quiet', onclick: extend }, '10 more minutes')] : null));
      tick();
    }
    body.replaceChildren(...content());
    if (focus) (body.querySelector(focus) ?? card).focus();
  }

  function content() {
    const refuseButton = h('button', { class: 'btn', 'data-act': 'refuse', onclick: () => openPanel('refuse') }, 'Refuse…', h('kbd', null, 'R'));
    if (panel === 'refuse') return [refusePanel()];
    if (state === 'waiting' && panel === 'always') {
      return [h('div', { class: 'panel' }, h('h3', null, `Always allow: ${request.always.covers}`), request.always.note ? h('p', { class: 'scope' }, request.always.note) : null,
        h('div', { class: 'row' }, h('button', { class: 'btn solid', 'data-act': 'confirm', onclick: () => decide('allow_always') }, 'Allow now, and always for this'), h('button', { class: 'btn', onclick: () => closePanel('always') }, 'Cancel')))];
    }
    if (state === 'waiting') {
      return [h('div', { class: 'acts' }, h('button', { class: 'btn solid', onclick: () => decide('allow_once') }, 'Allow once', h('kbd', null, 'A')),
        request.always ? h('button', { class: 'btn', 'data-act': 'always', 'aria-expanded': 'false', onclick: () => openPanel('always') }, 'Always for this…') : null, refuseButton),
      request.always ? h('p', { class: 'scope' }, h('b', null, 'Always would cover '), request.always.covers) : null];
    }
    const result = (heading, text, ...buttons) => [h('div', { class: 'result', tabindex: -1 }, heading, text ? h('p', null, text) : null, buttons.length ? h('div', { class: 'row' }, buttons) : null)];
    if (state === 'sending') return result('Waiting for the server…', sent.decision === 'refuse' ? 'Your reason is on its way.' : 'The bar lifts when the server confirms.');
    if (state === 'allowed') return result(sent.decision === 'allow_always' ? 'Allowed, and remembered for this.' : 'Allowed once.', message);
    if (state === 'refused') return result('Refused. The assistant receives:', `“${sent.reason}”`);
    if (state === 'expired') return result('Nobody answered in time, so it was refused.', 'The assistant has to ask again.', h('button', { class: 'btn', onclick: again }, 'Ask for a new proposal'));
    if (state === 'stale') {
      return result('The records changed after this was proposed, so it cannot be allowed.', stale.map((c) => `${c.ref ?? c.id}: ${c.field ?? 'value'} is now ${c.now} (was ${c.before}).`).join(' '),
        h('button', { class: 'btn solid', onclick: again }, 'Ask for a new proposal'), h('button', { class: 'btn', 'data-act': 'refuse', onclick: () => openPanel('refuse') }, 'Refuse…'));
    }
    return result('The server did not confirm. Some changes may have been made.', `${message} Check the records before trying again.`, h('button', { class: 'btn', onclick: () => send(sent) }, 'Send the same answer again'), refuseButton);
  }

  function refusePanel() {
    const send_ = h('button', { class: 'btn solid', disabled: true, onclick: () => decide('refuse', area.value.trim()) }, 'Send refusal');
    const area = h('textarea', { id: 'reason', maxlength: 2000, oninput: () => { send_.disabled = !area.value.trim(); }, onkeydown: (e) => {
      if (e.key === 'Escape') { e.preventDefault(); closePanel('refuse'); }
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && area.value.trim()) decide('refuse', area.value.trim());
    } });
    const chips = (request.reasons ?? ['Not now', 'Wrong records', 'Change the wording first']).map((r) => h('button', { class: 'btn', onclick: () => { area.value = r; send_.disabled = false; area.focus(); } }, r));
    return h('div', { class: 'panel' }, h('h3', null, h('label', { for: 'reason' }, 'Why not? The assistant receives your words.')), h('div', { class: 'chips' }, chips), area,
      h('div', { class: 'row' }, send_, h('button', { class: 'btn', onclick: () => closePanel('refuse') }, 'Back')));
  }

  function openPanel(name) { if (!may(state, name === 'refuse' ? 'refuse' : 'allow_always')) return; panel = name; render(name === 'refuse' ? 'textarea' : '[data-act=confirm]'); }
  function closePanel(name) { panel = null; render(`[data-act=${name}]`); }
  function keys(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || panel || e.composedPath()[0].matches?.('textarea,input')) return;
    const k = e.key.toLowerCase();
    if (k === 'a' && state === 'waiting') { e.preventDefault(); decide('allow_once'); }
    if (k === 'r' && may(state, 'refuse')) { e.preventDefault(); openPanel('refuse'); }
  }
  function again() { ui.emit('new-proposal', { id: request.id, version: request.version }); options.requestNew?.(request); }

  function decide(decision, reason) {
    if (!request || !may(state, decision)) return;
    if (ends && Date.now() >= ends.at) return expire();
    if (decision === 'refuse' && !reason) return openPanel('refuse');
    if (decision === 'allow_always' && !request.always) return;
    send(payload(request, decision, Date.now(), reason));
  }

  /** Hands the answer to the client. Success is only shown once the client says so. */
  function send(decision) {
    sent = decision; state = 'sending'; panel = null; message = '';
    const mine = ++run;
    render('.result');
    ui.say('Sending your answer.');
    ui.emit('decision', decision);
    if (!options.decide) return; // the page answers with resolve()
    Promise.resolve().then(() => options.decide(decision)).then((out) => { if (mine === run) resolve(out ?? { ok: true }); }, (error) => { if (mine === run) resolve({ ok: false, message: error?.message }); });
  }

  /** { ok, message?, current? }. `current` values that differ from the proposal hold the gate shut. */
  function resolve(out = {}) {
    if (state !== 'sending') return;
    if (out.current && sent.decision !== 'refuse' && staleChanges(request.changes, out.current).length) { state = 'waiting'; return setCurrent(out.current); }
    message = out.message ?? '';
    state = out.ok === false ? 'failed' : sent.decision === 'refuse' ? 'refused' : 'allowed';
    render('.result');
    ui.say(state === 'failed' ? 'The server did not confirm.' : TAG[state]);
  }

  function setCurrent(values = {}) {
    current = { ...current, ...values };
    if (!request || !(may(state, 'refuse'))) return;
    stale = staleChanges(request.changes, current);
    if (stale.length) { state = 'stale'; panel = null; ui.say('The records changed. This cannot be allowed.'); ui.emit('stale', { id: request.id, changes: stale }); }
    else if (state === 'stale') state = 'waiting';
    renderTop(); render();
  }

  async function extend() {
    const mine = run;
    try {
      const at = await options.extend(600, request);
      if (mine !== run || !may(state, 'refuse')) return;
      ends = { ...ends, at: expiry({ expiresAt: at }, Date.now()).at };
      announced = 0; tick();
    } catch { ui.say('Could not extend the time.'); }
  }

  function update(next) {
    run++;
    request = next?.request ?? null;
    state = 'waiting'; panel = null; stale = []; current = {}; sent = null; message = ''; announced = 0;
    card.hidden = !request; empty.hidden = !!request;
    if (!request) return;
    ends = expiry(request, Date.now());
    renderTop(); render();
    if (next.current) setCurrent(next.current);
    tick();
  }

  update(options);
  timer = setInterval(tick, 500);

  return {
    update, resolve, setCurrent,
    state: () => state,
    destroy() { run++; clearInterval(timer); ui.remove(); },
  };
}
