/**
 * Avisos curtos ("toast") para confirmar ações sem interromper a navegação.
 */

import { h } from '../core/dom.js';
import { icon } from './icons.js';

let stack = null;

function ensureStack() {
  if (!stack) {
    stack = h('div.toast-stack', { role: 'status', 'aria-live': 'polite' });
    document.body.append(stack);
  }
  return stack;
}

export function toast(message, { iconName = 'check', duration = 2400 } = {}) {
  const node = h('div.toast', null, [icon(iconName, { size: 17, stroke: 2.4 }), message]);
  ensureStack().append(node);
  setTimeout(() => {
    node.style.transition = 'opacity 200ms ease, transform 200ms ease';
    node.style.opacity = '0';
    node.style.transform = 'translateY(6px)';
    setTimeout(() => node.remove(), 220);
  }, duration);
}
