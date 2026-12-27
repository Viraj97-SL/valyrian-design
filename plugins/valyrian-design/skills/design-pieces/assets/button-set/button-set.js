// button-set: groups, the joined tray and <valyrian-button> on top of core.js.
import { button, sheet, use, icons, el } from './core.js';
export { button, use, families, icons } from './core.js';

Object.assign(icons, {
  arrow: 'M4 12h15M13 6l6 6-6 6', plus: 'M12 5v14M5 12h14', heart: 'M12 20S4 15 4 9.500C4 5.500 9.500 4 12 8c2.500-4 8-2.500 8 1.500C20 15 12 20 12 20z',
  bag: 'M5 8h14l-1 12H6zM9 8V7a3 3 0 0 1 6 0v1', mail: 'M4 6h16v12H4zM4 7l8 6 8-6', search: 'M10.500 4a6.500 6.500 0 1 0 0 13a6.500 6.500 0 1 0 0-13M15.500 15.500L20 20',
  share: 'M12 15V4M8 8l4-4 4 4M5 13v7h14v-7',
});

const GROUP = `
.vb-group{display:flex;flex-wrap:wrap;gap:12px;align-items:center}
.vb-tray{--h:44px;display:inline-flex;flex-wrap:wrap;gap:2px;padding:4px;cursor:default;font-size:inherit;justify-content:flex-start;min-height:0}
.vb-tray:hover{filter:none}.vb-tray:is(:active){transform:none}
.vb-tray>.vb{--h:36px;font-size:14px}.vb-tray>.vb .vb-in::after{display:none}
.vb-tray>.vb[data-kind=quiet]{color:var(--vb-secondary-ink,var(--si))}
.vb-tray>.vb[aria-pressed=true]{color:var(--vb-primary-ink,var(--pi))}
.vb-tray>.vb[aria-pressed=true]::before{opacity:1;background:var(--tile,linear-gradient(#0000,#0000)) 0 0/var(--tile-size,128px),var(--paint-on,linear-gradient(var(--vb-primary,var(--p)),var(--vb-primary,var(--p))));box-shadow:var(--shp)}
.vb-tray>.vb[aria-pressed=true]::after{opacity:1}
`;

/**
 * mount(element, options): one button, or a group when `items` is given.
 * Group options: items, joined (a tray), toggle ('single' or 'multi'), name (what the group is for).
 * Everything else is shared with each item: family, size, kind.
 */
export function mount(element, options = {}) {
  const { items, joined, toggle, name, onToggle, ...shared } = options;
  if (!items) {
    const one = button(element, shared);
    return { buttons: [one], ready: one.ready, set: one.set, update: one.update, destroy: one.destroy };
  }
  sheet(element, 'group', GROUP);
  const family = shared.family ?? 'plain', group = el('div', joined ? 'vb vb-group vb-tray' : 'vb-group');
  group.setAttribute('role', 'group'); if (name) group.setAttribute('aria-label', name);
  if (joined) Object.assign(group.dataset, { family, kind: 'secondary', size: shared.size ?? 'md' });
  element.append(group);
  const buttons = items.map((item, i) => {
    const pressed = toggle ? !!item.pressed : undefined;
    const b = button(group, { ...shared, ...(joined ? { kind: 'quiet', size: 'sm' } : {}), ...item, pressed, family });
    if (toggle) b.node.addEventListener('click', () => {
      if (b.node.disabled) return;
      buttons.forEach((other, j) => other.node.setAttribute('aria-pressed', String(toggle === 'single' ? i === j : j === i ? other.node.getAttribute('aria-pressed') !== 'true' : other.node.getAttribute('aria-pressed') === 'true')));
      const on = buttons.flatMap((other, j) => (other.node.getAttribute('aria-pressed') === 'true' ? [j] : []));
      onToggle?.(on); element.dispatchEvent(new CustomEvent('button-set:toggle', { bubbles: true, detail: { on } }));
    });
    return b;
  });
  return {
    buttons, ready: use(group, family),
    set(state, i = 0) { buttons[i]?.set(state); },
    update(more) { const { items: next, ...rest } = more; buttons.forEach((b, i) => b.update({ ...rest, ...next?.[i] })); if (joined && rest.family) group.dataset.family = rest.family; },
    destroy() { buttons.forEach((b) => b.destroy()); group.remove(); },
  };
}

/**
 * <valyrian-button family="leather" kind="primary" size="lg" icon="bag">Add to bag</valyrian-button>
 * Set `.action` for busy, done and failed. The button inside is a real one, so it submits forms.
 */
export function define(tag = 'valyrian-button') {
  if (customElements.get(tag)) return;
  const ATTRS = ['family', 'kind', 'size', 'label', 'href', 'type', 'icon', 'icon-after', 'icon-only', 'disabled', 'busy-label', 'done-label', 'failed-label'];
  customElements.define(tag, class extends HTMLElement {
    static observedAttributes = [...ATTRS, 'state'];
    connectedCallback() {
      if (this.api) return;
      this.text ??= this.textContent.trim(); this.textContent = ''; this.style.display ||= 'inline-block';
      this.api = button(this, { ...this.read(), action: this.action && ((e) => this.action(e)) });
      this.ready = this.api.ready;
      if (this.hasAttribute('state')) this.api.set(this.getAttribute('state'));
    }
    disconnectedCallback() { if (this.isConnected) return; this.api?.destroy(); this.api = null; }
    attributeChangedCallback(name, _, value) { if (!this.api) return; if (name === 'state') this.api.set(value ?? 'rest'); else this.api.update(this.read()); }
    read() {
      const o = {};
      for (const a of ATTRS) {
        const key = a.replace(/-(\w)/g, (_, c) => c.toUpperCase());
        if (a === 'icon-only' || a === 'disabled') o[key] = this.hasAttribute(a);
        else if (this.hasAttribute(a)) o[key] = this.getAttribute(a);
      }
      o.label ||= this.text || 'Continue';
      return o;
    }
  });
}
