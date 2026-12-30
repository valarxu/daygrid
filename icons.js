/* Small, fixed-width line icons shared by the planner and task editor. */
const glyphs = {
  zoomIn: '<circle cx="10" cy="10" r="7.2"/><path d="M15.4 15.4 21 21M7 10h6m-3-3v6"/>',
  zoomOut: '<circle cx="10" cy="10" r="7.2"/><path d="M15.4 15.4 21 21M7 10h6"/>',
  checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  help: '<circle cx="12" cy="12" r="9.25"/><path d="M9.2 9a2.85 2.85 0 0 1 5.6.65c0 2.2-2.8 2.25-2.8 4M12 17h.01"/>',
  settings: '<path d="M10 2h4l.75 2.6 2.35 1.3 2.5-.6 2 3.4-1.8 2v2.6l1.8 2-2 3.4-2.5-.6-2.35 1.3L14 22h-4l-.75-2.6-2.35-1.3-2.5.6-2-3.4 1.8-2v-2.6l-1.8-2 2-3.4 2.5.6 2.35-1.3z"/><circle cx="12" cy="12" r="3.4"/>',
  left: '<path d="m14.5 6-6 6 6 6"/>',
  right: '<path d="m9.5 6 6 6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  shapes: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
  clock: '<circle cx="12" cy="12" r="9.4"/><path d="M12 6.6v6l3.8 2"/>',
  edit: '<path d="m15 5 4 4M4 16 17 3a1.5 1.5 0 0 1 2 0l2 2a1.5 1.5 0 0 1 0 2L8 20l-5 1z"/>',
  undo: '<path d="m9 5-6 6 6 6M3 11h11c4.8 0 6.8 2.3 6.8 7.4"/>',
  eraser: '<path d="m4 17 4 4h5l8-9a2.1 2.1 0 0 0 0-3l-6-5a2.1 2.1 0 0 0-3 .2L4 14a2.1 2.1 0 0 0 0 3ZM8 10l8 7M12 21h9"/>',
  notebook: '<rect x="5" y="2.5" width="15" height="19" rx="2"/><path d="M10 7h6m-6 4h4M3 7h3M3 12h3M3 17h3"/>',
  pointer: '<path d="M5 4 21 11l-7 2 5 6-2.6 2.2L11 15l-3 6zM3 9l-1 1m8-7 1-1"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v5m8-5v5M3 11h18"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  moon: '<path d="M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14Z"/><path d="M17 3v6m-3-3h6"/>',
  travel: '<path d="m3 10 1.5-1.5 8.5 1L18 4.6c1.1-1.1 2.6-1.5 3.3-.8.7.7.3 2.2-.8 3.3l-4.9 5 1 8.5-1.5 1.5-3.6-6.8-4.3 3.2-.1 2.5-1 1-1.9-3.1L1 17l1-1 2.6-.1 3.1-4.2Z" transform="translate(.5 -1) scale(.98)"/>',
  film: '<rect x="2.5" y="4" width="19" height="16" rx="3"/><path d="m10 9 5 3-5 3Z" fill="currentColor"/><path d="M6 4v16M18 4v16M3 9h3m-3 6h3m12-6h3m-3 6h3"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="3.5"/>',
  play: '<path fill="currentColor" d="M6 4.5v15l13-7.5Z"/>',
  cycle: '<path d="m15 2 4 4-4 4M5 12v-2a4 4 0 0 1 4-4h10M9 22l-4-4 4-4m10-2v2a4 4 0 0 1-4 4H5"/>',
  dumbbell: '<g transform="rotate(-42 12 12)"><rect x="4" y="5" width="4" height="14" rx="1.2"/><rect x="16" y="5" width="4" height="14" rx="1.2"/><path d="M8 12h8M1.4 9v6m21.2-6v6"/></g>',
  language: '<path d="M12 16H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2M8.8 13l3.2-7 3.2 7m-5.4-2h4.4"/>',
  book: '<path d="M12 6Q8 3 2 4.5v14Q8 17 12 20q4-3 10-1.5v-14Q16 3 12 6v14"/>',
  game: '<path d="M9 6h6c3.5 0 5 1 6 6l1 5c.4 2.7-2 3.8-4 2l-3-3H9l-3 3c-2 1.8-4.4.7-4-2l1-5c1-5 2.5-6 6-6z"/><path d="M6 11h4M8 9v4m7-1h.1m2.4-2h.1"/>',
  pot: '<path d="M4 10h16v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3zm-2 3h2m16 0h2M3 7h18M10 4h4"/>',
  tv: '<rect x="2.5" y="6.5" width="19" height="14" rx="2.5"/><path d="m8 2.5 4 4 4-4m-6 8 5 3-5 3z"/>',
  coffee: '<path d="M3 9h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zm14 1h2a3 3 0 0 1 0 6h-2M6 3v2m4-3v3m4-2v2"/>',
  work: '<rect x="2" y="6.5" width="20" height="14" rx="2.5"/><path d="M8 6V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v1M2 12q10 3 20 0m-10 0v3"/>',
  star: '<path d="m12 2 3 6 7 1-5 5 1.5 7-6.5-3.5L5.5 21 7 14 2 9l7-1z"/>'
}
function icon(name) {
  return '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">' + glyphs[name] + '</svg>'
}
document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon) })
