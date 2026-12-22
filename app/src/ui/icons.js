/**
 * Ícones em SVG inline (traço 2px, 24px). Sem emojis e sem dependência externa.
 */

const PATHS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V21h13V9.5"/><path d="M9.5 21v-6h5v6"/>',
  grid: '<rect x="3" y="3" width="7.5" height="7.5" rx="1.6"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.6"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.6"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.6"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-9.6A4.4 4.4 0 0 1 12 7.4a4.4 4.4 0 0 1 7.5 3C19.5 15.4 12 20 12 20Z"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3.2 2"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.5 15.5 4.2 4.2"/>',
  menu: '<path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/>',
  close: '<path d="m6 6 12 12"/><path d="m18 6-12 12"/>',
  chevronLeft: '<path d="m14.5 5-7 7 7 7"/>',
  chevronRight: '<path d="m9.5 5 7 7-7 7"/>',
  chevronDown: '<path d="m5 9.5 7 7 7-7"/>',
  play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/>',
  expand: '<path d="M9 4H4v5"/><path d="M15 4h5v5"/><path d="M15 20h5v-5"/><path d="M9 20H4v-5"/>',
  collapse: '<path d="M4 9h5V4"/><path d="M20 9h-5V4"/><path d="M20 15h-5v5"/><path d="M4 15h5v5"/>',
  reload: '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v4.5h-4.5"/>',
  external: '<path d="M14 4h6v6"/><path d="M20 4 11 13"/><path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>',
  wifiOff: '<path d="M3 4.5 20.5 20"/><path d="M8.6 12.6a5 5 0 0 1 6.8.2"/><path d="M5.2 9.2a10.4 10.4 0 0 1 3.1-1.8"/><path d="M15.6 7.6a10.4 10.4 0 0 1 3.2 1.6"/><path d="M2 6a15 15 0 0 1 4-2.2"/><path d="M18 3.8A15 15 0 0 1 22 6"/><circle cx="12" cy="17.5" r="1.4" fill="currentColor" stroke="none"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
  trash: '<path d="M4 7h16"/><path d="M9.5 7V4.5h5V7"/><path d="M6.5 7l1 13h9l1-13"/><path d="M10.5 11v5.5"/><path d="M13.5 11v5.5"/>',
  warning: '<path d="M12 4.5 21 20H3z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.2" r="1.1" fill="currentColor" stroke="none"/>',
  info: '<circle cx="12" cy="12" r="8.7"/><path d="M12 11v5.5"/><circle cx="12" cy="7.8" r="1.1" fill="currentColor" stroke="none"/>',
  gamepad: '<path d="M7.5 8.5h9a4.5 4.5 0 0 1 4.4 5.4l-.6 3A2.4 2.4 0 0 1 16 18l-1.4-1.6h-5.2L8 18a2.4 2.4 0 0 1-4.3-1.1l-.6-3A4.5 4.5 0 0 1 7.5 8.5Z"/><path d="M9 11v3"/><path d="M7.5 12.5h3"/><circle cx="16" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="14.2" cy="14" r="1.1" fill="currentColor" stroke="none"/>',
  sparkle: '<path d="M12 3.5 13.8 9l5.7 1.9-5.7 1.9L12 18.4l-1.8-5.6L4.5 10.9 10.2 9z"/>',
  arrowRight: '<path d="M4 12h15"/><path d="m13 6 6 6-6 6"/>',
  externalSmall: '<path d="M8 16 16 8"/><path d="M9.5 8H16v6.5"/>',
  shield: '<path d="M12 3.5 19.5 6v6c0 4.2-3.1 7.4-7.5 8.5-4.4-1.1-7.5-4.3-7.5-8.5V6z"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 14.5a7.6 7.6 0 0 0 0-5l1.5-1.2-1.9-3.2-1.8.7a7.6 7.6 0 0 0-4.3-2.5L12.6 1h-3.7l-.3 2.3A7.6 7.6 0 0 0 4.3 5.8l-1.8-.7-1.9 3.2L2.1 9.5a7.6 7.6 0 0 0 0 5l-1.5 1.2 1.9 3.2 1.8-.7a7.6 7.6 0 0 0 4.3 2.5l.3 2.3h3.7l.3-2.3a7.6 7.6 0 0 0 4.3-2.5l1.8.7 1.9-3.2z"/>',
  download: '<path d="M12 4v10"/><path d="m7.5 10 4.5 4.5L16.5 10"/><path d="M5 19h14"/>',
};

export function icon(name, { size = 22, stroke = 2, className = '' } = {}) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', String(stroke));
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  if (className) svg.setAttribute('class', className);
  svg.innerHTML = PATHS[name] || PATHS.info;
  return svg;
}

export default icon;
