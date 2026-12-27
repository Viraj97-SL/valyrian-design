/**
 * A small, forgiving reader of TeX formulas into MathML nodes, enough for the formulas that turn up in answers:
 * fractions, roots, sub and superscripts, sums, Greek and the usual signs. A formula that is only half written
 * still reads; a command it does not know is shown as written. Nodes are { tag, math: true, a, c }.
 */
const greek = 'alpha α beta β gamma γ delta δ epsilon ε varepsilon ε zeta ζ eta η theta θ iota ι kappa κ lambda λ mu μ nu ν xi ξ pi π rho ρ sigma σ tau τ phi φ varphi φ chi χ psi ψ omega ω Gamma Γ Delta Δ Theta Θ Lambda Λ Xi Ξ Pi Π Sigma Σ Phi Φ Psi Ψ Omega Ω partial ∂ nabla ∇ infty ∞ ell ℓ';
const signs = 'cdot ⋅ times × div ÷ pm ± le ≤ leq ≤ ge ≥ geq ≥ ne ≠ neq ≠ approx ≈ sim ∼ equiv ≡ propto ∝ to → rightarrow → leftarrow ← mapsto ↦ Rightarrow ⇒ in ∈ notin ∉ subset ⊂ subseteq ⊆ cup ∪ cap ∩ emptyset ∅ forall ∀ exists ∃ mid ∣ vert | lvert | rvert | Vert ‖ ldots … cdots ⋯ dots … circ ∘ odot ⊙ otimes ⊗ oplus ⊕ langle ⟨ rangle ⟩ lfloor ⌊ rfloor ⌋ lceil ⌈ rceil ⌉ land ∧ lor ∨ neg ¬';
const big = 'sum ∑ prod ∏ int ∫ bigcup ⋃ bigcap ⋂';
const table = s => new Map(s.match(/\S+ \S+/g).map(p => p.split(' ')));
const GREEK = table(greek), SIGNS = table(signs), BIG = table(big);
const NAMES = new Set('log ln exp sin cos tan max min arg lim sup inf det Pr softmax argmax argmin'.split(' '));

const el = (tag, c, a = {}) => ({ tag, math: true, a, c: typeof c === 'string' ? [c] : c });
const row = list => (list.length === 1 ? list[0] : el('mrow', list));

export function tex(source, display = false) {
  const s = String(source).slice(0, 4000);
  let i = 0, depth = 0;
  const space = () => { while (/\s/.test(s[i] ?? '')) i++; };
  const raw = () => {                                   // the letters inside {...}, spaces kept
    space();
    if (s[i] !== '{') return s[i++] ?? '';
    let d = 0, from = ++i;
    for (; i < s.length; i++) { if (s[i] === '{') d++; else if (s[i] === '}') { if (!d) break; d--; } }
    return s.slice(from, i++).replace(/\\([_%&#$ {}])/g, '$1');
  };
  const atom = () => {
    space();
    const c = s[i];
    if (c === undefined || depth > 24) { i = s.length; return el('mrow', []); }
    if (c === '{') { i++; depth++; const list = seq('}'); depth--; return row(list); }
    if (c === '\\') {
      const name = /^\\([a-zA-Z]+|.)?/.exec(s.slice(i))[1] ?? '';
      i += name.length + 1;
      if (name === 'frac' || name === 'dfrac' || name === 'tfrac') { depth++; const a = atom(), b = atom(); depth--; return el('mfrac', [a, b]); }
      if (name === 'sqrt') {
        space();
        let root;
        if (s[i] === '[') { i++; root = row(seq(']')); }
        depth++; const body = atom(); depth--;
        return root ? el('mroot', [body, root]) : el('msqrt', [body]);
      }
      if (/^(text|textrm|textbf|mathrm|operatorname|mbox)$/.test(name)) return el('mtext', raw());
      if (/^(mathbf|mathit|boldsymbol|vec|hat|bar|tilde)$/.test(name)) {
        depth++; const body = atom(); depth--;
        const mark = { vec: '→', hat: '^', bar: '‾', tilde: '~' }[name];
        return mark ? el('mover', [body, el('mo', mark)], { accent: 'true' }) : el('mstyle', [body], name === 'mathit' ? {} : { style: 'font-weight:700' });
      }
      if (name === 'left' || name === 'right') { space(); if (s[i] === '.') { i++; return el('mrow', []); } return atom(); }
      if (GREEK.has(name)) return el('mi', GREEK.get(name));
      if (SIGNS.has(name)) return el('mo', SIGNS.get(name));
      if (BIG.has(name)) return el('mo', BIG.get(name), { largeop: 'true' });
      if (NAMES.has(name)) return el('mi', name, { mathvariant: 'normal' });
      if (name === ',' || name === ';' || name === ':' || name === ' ') return el('mspace', [], { width: '0.25em' });
      if (name === 'quad' || name === 'qquad') return el('mspace', [], { width: name === 'quad' ? '1em' : '2em' });
      if (name === '{' || name === '}' || name === '|') return el('mo', name);
      return el('mtext', name.length === 1 ? name : `\\${name}`);
    }
    const num = /^\d+(?:[.,]\d+)*/.exec(s.slice(i));
    if (num) { i += num[0].length; return el('mn', num[0]); }
    i++;
    if (/\p{L}/u.test(c)) return el('mi', c);
    return el('mo', c === '-' ? '−' : c === "'" ? '′' : c);
  };
  const seq = end => {
    const out = [];
    for (space(); i < s.length; space()) {
      if (s[i] === end) { i++; break; }
      if (s[i] === '}') { i++; continue; }
      let base = s[i] === '^' || s[i] === '_' ? el('mrow', []) : atom(), sub, sup;
      for (space(); s[i] === '^' || s[i] === '_'; space()) {
        const up = s[i++] === '^';
        depth++; const part = atom(); depth--;
        if (up) sup = part; else sub = part;
      }
      if (sub || sup) {
        const over = display && base.a.largeop && base.c[0] !== '∫';
        const tag = sub && sup ? (over ? 'munderover' : 'msubsup') : sub ? (over ? 'munder' : 'msub') : (over ? 'mover' : 'msup');
        base = el(tag, [base, sub, sup].filter(Boolean));
      }
      out.push(base);
    }
    return out;
  };
  return el('math', [el('mrow', seq())], { display: display ? 'block' : 'inline' });
}
