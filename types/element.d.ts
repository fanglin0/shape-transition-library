import type { Morph } from './index';

export interface GestaltMorphElement extends HTMLElement {
  /** The underlying instance; null while disconnected. */
  readonly morph: Morph | null;
}

/** Register the element under another tag name (already done for 'gestalt-morph'). */
export function defineElement(tag?: string): void;

declare global {
  interface HTMLElementTagNameMap {
    'gestalt-morph': GestaltMorphElement;
  }
}
