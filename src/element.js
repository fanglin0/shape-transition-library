// <gestalt-morph> custom element: the no-JavaScript way to use the library.
//
//   <gestalt-morph sequence="gestalt" style="height: 60vh"></gestalt-morph>
//   <gestalt-morph autoplay palette="dusk" count="60"></gestalt-morph>
//   <gestalt-morph formation="fill" shape="heart" glyphs="triangle,circle" size="auto"></gestalt-morph>
//
// Attributes: sequence, autoplay, palette, count, glyphs, formation, shape,
// size, speed, tempo, density, color-count, background, seed, paused.
// Changing an attribute updates the animation live. The underlying
// instance is available as element.morph for anything more advanced.

import { createMorph } from './index.js';

const ATTRS = [
  'sequence', 'autoplay', 'palette', 'count', 'glyphs', 'formation', 'shape', 'size',
  'speed', 'tempo', 'density', 'color-count', 'background', 'seed', 'paused'
];

function num(v) {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : undefined;
}

function readOptions(el) {
  const o = {};
  const a = (name) => el.getAttribute(name);
  if (a('palette')) o.palette = a('palette').includes(',') ? a('palette').split(',').map((s) => s.trim()) : a('palette');
  if (a('count') != null) o.count = num(a('count'));
  if (a('glyphs')) o.glyphs = a('glyphs').split(',').map((s) => s.trim()).filter(Boolean);
  if (a('formation')) o.formation = a('shape') ? { type: a('formation'), shape: a('shape') } : a('formation');
  if (a('size')) o.size = a('size') === 'auto' ? 'auto' : a('size').includes(',') ? a('size').split(',').map(num) : num(a('size'));
  for (const k of ['speed', 'tempo', 'density']) if (a(k) != null) o[k] = num(a(k));
  if (a('color-count') != null) o.colorCount = num(a('color-count'));
  if (a('background')) o.background = a('background');
  for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k];
  return o;
}

export function defineElement(tag = 'gestalt-morph') {
  if (typeof customElements === 'undefined' || customElements.get(tag)) return;

  class GestaltMorphElement extends HTMLElement {
    static get observedAttributes() { return ATTRS; }

    connectedCallback() {
      if (this._morph) return;
      if (!this.shadowRoot) {
        const root = this.attachShadow({ mode: 'open' });
        root.innerHTML = '<style>:host{display:block;position:relative;min-height:240px}div{position:absolute;inset:0}</style><div part="stage"></div>';
      }
      const seed = this.getAttribute('seed');
      this._morph = createMorph(this.shadowRoot.querySelector('div'), {
        ...readOptions(this),
        seed: seed != null ? seed : undefined,
        sequence: this.getAttribute('sequence') || undefined,
        autoplay: !this.getAttribute('sequence') && this.hasAttribute('autoplay')
      });
      this._morph.on('scene', (s) => this.dispatchEvent(new CustomEvent('scene', { detail: s })));
      if (this.hasAttribute('paused')) this._morph.pause();
    }

    disconnectedCallback() {
      if (this._morph) this._morph.destroy();
      this._morph = null;
    }

    attributeChangedCallback(name, oldValue, value) {
      const m = this._morph;
      if (!m || oldValue === value) return;
      if (name === 'paused') { value == null ? m.resume() : m.pause(); return; }
      if (name === 'sequence' || name === 'autoplay' || name === 'seed') {
        // structural change: rebuild
        this.disconnectedCallback();
        this.connectedCallback();
        return;
      }
      m.set(readOptions(this));
    }

    /** The underlying morph instance (see createMorph). */
    get morph() { return this._morph; }
  }

  customElements.define(tag, GestaltMorphElement);
}

defineElement();
