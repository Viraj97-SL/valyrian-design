/**
 * What a screen reader should hear while an answer arrives: whole sentences, once each. Code, tables and
 * formulas are named when they are finished and never read out letter by letter.
 */
const plain = list => list.map(n => n.v ?? n.tex ?? (n.c ? plain(n.c) : ' ')).join('');
const whole = text => /^[\s\S]*(?:[.!?]["')\]]?(?=\s)|[。！？])/.exec(text)?.[0] ?? '';
const count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

function words(b) {
  if (b.type === 'p' || b.type === 'h') return plain(b.c);
  if (b.type === 'quote') return b.c.map(words).join('\n');
  if (b.type === 'ul' || b.type === 'ol') return b.items.map(i => i.c.map(words).join(' ')).join('\n');
  return '';
}
const label = b => (b.type === 'code' ? `Code block${b.lang ? `, ${b.lang}` : ''}, ${count(b.text.split('\n').length, 'line')}.`
  : b.type === 'table' ? `Table, ${count(b.head.length, 'column')}, ${count(b.rows.length, 'row')}.`
  : b.type === 'math' ? 'Formula.' : '');

export function announcer() {
  let said = [];
  return {
    /** The words that are new and complete, or ''. */
    next(blocks, done = false) {
      const out = [];
      blocks.forEach((b, i) => {
        const open = !done && i === blocks.length - 1;
        const name = label(b);
        if (name) { if (!open && !said[i]) { out.push(name); said[i] = 1; } return; }
        const all = words(b);
        const ready = open ? whole(all) : all;
        const had = said[i] ?? 0;
        if (ready.length > had) { out.push(ready.slice(had).trim()); said[i] = ready.length; }
      });
      return out.filter(Boolean).join(' ');
    },
    reset() { said = []; },
  };
}
