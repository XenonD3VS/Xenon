'use strict';
/* ==========================================================================
   Icons – hand drawn 24×24 glyphs + full-bleed app icon artwork
   ========================================================================== */

const STROKE = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';

const PHONE_PATH = 'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z';
const HEART_PATH = 'M12 20.3s-7.4-4.6-9.5-9.3C1 7.6 3.1 4.2 6.6 4.2c2.1 0 3.6 1.1 4.6 2.7h1.6c1-1.6 2.5-2.7 4.6-2.7 3.5 0 5.6 3.4 4.1 6.8-2.1 4.7-9.5 9.3-9.5 9.3z';
const BUBBLE_PATH = 'M12 3.2c-5.4 0-9.8 3.6-9.8 8 0 2.6 1.5 4.9 3.9 6.4-.2 1.3-.8 2.6-1.9 3.5 2 0 3.8-.8 5.1-1.9.9.2 1.8.3 2.7.3 5.4 0 9.8-3.6 9.8-8.1S17.4 3.2 12 3.2z';
const STAR_PATH = 'M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3-4.6-4.4 6.3-.9z';
const FLAME_PATH = 'M12 22.2c4.2 0 7.3-2.9 7.3-7.2 0-3.5-2-6.4-4.4-8.6.1 2.4-1 4.1-2.6 4.7.1-3.4-1.3-6.9-4.2-9.3.2 3.7-3.7 6.8-3.7 12.9 0 4.4 3.3 7.5 7.6 7.5z';

const GLYPHS = {
  'chevron-left': `<path ${STROKE} stroke-width="2.6" d="M15.5 4L7.5 12l8 8"/>`,
  'chevron-right': `<path ${STROKE} stroke-width="2.4" d="M9 5l7 7-7 7"/>`,
  'chevron-down': `<path ${STROKE} d="M6 9l6 6 6-6"/>`,
  'chevron-up': `<path ${STROKE} d="M18 15l-6-6-6 6"/>`,
  plus: `<path ${STROKE} d="M12 5v14M5 12h14"/>`,
  minus: `<path ${STROKE} d="M5 12h14"/>`,
  x: `<path ${STROKE} d="M18 6L6 18M6 6l12 12"/>`,
  check: `<path ${STROKE} stroke-width="2.4" d="M20 6.5L9.2 17.3 4 12"/>`,
  search: `<circle ${STROKE} cx="10.8" cy="10.8" r="6.8"/><path ${STROKE} d="M20 20l-4.2-4.2"/>`,
  compose: `<path ${STROKE} d="M12 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20h11a2.5 2.5 0 0 0 2.5-2.5V12"/><path ${STROKE} d="M18.3 2.9a2 2 0 0 1 2.8 2.8l-8.6 8.6-3.7.9.9-3.7z"/>`,
  trash: `<path ${STROKE} d="M4 7h16M10 11v6M14 11v6M6 7l1 12.2A2 2 0 0 0 9 21h6a2 2 0 0 0 2-1.8L18 7M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7"/>`,
  share: `<path ${STROKE} d="M12 3v12M8 7l4-4 4 4"/><path ${STROKE} d="M8.5 10.5H7A2.5 2.5 0 0 0 4.5 13v5.5A2.5 2.5 0 0 0 7 21h10a2.5 2.5 0 0 0 2.5-2.5V13a2.5 2.5 0 0 0-2.5-2.5h-1.5"/>`,
  heart: `<path ${STROKE} d="${HEART_PATH}"/>`,
  'heart-fill': `<path fill="currentColor" d="${HEART_PATH}"/>`,
  chat: `<path ${STROKE} d="M20.5 11.3a8.4 8.4 0 0 1-12.2 7.5L3.5 20.2l1.4-4.4a8.4 8.4 0 1 1 15.6-4.5z"/>`,
  bubble: `<path fill="currentColor" d="${BUBBLE_PATH}"/>`,
  repeat: `<path ${STROKE} d="M17 2.5l3.5 3.5L17 9.5"/><path ${STROKE} d="M3.5 11V9.5A3.5 3.5 0 0 1 7 6h13.5"/><path ${STROKE} d="M7 21.5L3.5 18 7 14.5"/><path ${STROKE} d="M20.5 13v1.5A3.5 3.5 0 0 1 17 18H3.5"/>`,
  bookmark: `<path ${STROKE} d="M18.5 21l-6.5-4.6L5.5 21V5.5A2.5 2.5 0 0 1 8 3h8a2.5 2.5 0 0 1 2.5 2.5z"/>`,
  more: `<circle fill="currentColor" cx="5" cy="12" r="1.9"/><circle fill="currentColor" cx="12" cy="12" r="1.9"/><circle fill="currentColor" cx="19" cy="12" r="1.9"/>`,
  'more-circle': `<circle ${STROKE} cx="12" cy="12" r="9.5"/><circle fill="currentColor" cx="7.8" cy="12" r="1.3"/><circle fill="currentColor" cx="12" cy="12" r="1.3"/><circle fill="currentColor" cx="16.2" cy="12" r="1.3"/>`,
  phone: `<path ${STROKE} d="${PHONE_PATH}"/>`,
  'phone-fill': `<path fill="currentColor" d="${PHONE_PATH}"/>`,
  'phone-down': `<path fill="currentColor" transform="rotate(135 12 12) translate(0.6 0.4)" d="${PHONE_PATH}"/>`,
  'phone-in': `<path fill="currentColor" d="${PHONE_PATH}"/><path ${STROKE} stroke-width="1.8" d="M21 3l-5.5 5.5M15.5 4v4.5H20"/>`,
  'phone-out': `<path fill="currentColor" d="${PHONE_PATH}"/><path ${STROKE} stroke-width="1.8" d="M15.5 8.5L21 3M16.5 3H21v4.5"/>`,
  video: `<rect ${STROKE} x="2.5" y="6" width="13.5" height="12" rx="3"/><path ${STROKE} d="M16 10.2l5.5-3.2v10l-5.5-3.2z"/>`,
  'video-fill': `<rect fill="currentColor" x="2" y="5.5" width="14.5" height="13" rx="3.2"/><path fill="currentColor" d="M17.5 10l4.5-3v10l-4.5-3z"/>`,
  mic: `<rect ${STROKE} x="9" y="2.5" width="6" height="11.5" rx="3"/><path ${STROKE} d="M5.5 10.5a6.5 6.5 0 0 0 13 0M12 17v4"/>`,
  'mic-off': `<path ${STROKE} d="M15 9.4V5.5a3 3 0 0 0-5.7-1.3M9 9v2a3 3 0 0 0 5.1 2.1M18.5 10.5a6.5 6.5 0 0 1-1.1 3.6M5.5 10.5a6.5 6.5 0 0 0 10.7 5M12 17v4M3 3l18 18"/>`,
  speaker: `<path fill="currentColor" d="M11 4.5L6.3 8.5H3.5a1 1 0 0 0-1 1v5a1 1 0 0 0 1 1h2.8l4.7 4z"/><path ${STROKE} d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9.2 9.2 0 0 1 0 13"/>`,
  keypad: [4.5, 10, 15.5].map(y => [6, 12, 18].map(x => `<circle fill="currentColor" cx="${x}" cy="${y}" r="1.9"/>`).join('')).join('') + '<circle fill="currentColor" cx="12" cy="21" r="1.9"/>',
  person: `<circle ${STROKE} cx="12" cy="8" r="4"/><path ${STROKE} d="M4.5 21c.6-4.2 3.7-6.6 7.5-6.6s6.9 2.4 7.5 6.6"/>`,
  'person-fill': `<circle fill="currentColor" cx="12" cy="7.8" r="4.3"/><path fill="currentColor" d="M3.8 21.5c.4-4.7 3.9-7.6 8.2-7.6s7.8 2.9 8.2 7.6z"/>`,
  'person-circle': `<circle fill="currentColor" opacity=".25" cx="12" cy="12" r="11"/><circle fill="currentColor" cx="12" cy="9.5" r="3.8"/><path fill="currentColor" d="M5.3 19.2c1.1-2.9 3.6-4.4 6.7-4.4s5.6 1.5 6.7 4.4A10 10 0 0 1 12 22a10 10 0 0 1-6.7-2.8z"/>`,
  'person-add': `<circle ${STROKE} cx="10" cy="8" r="4"/><path ${STROKE} d="M2.5 21c.6-4.2 3.7-6.6 7.5-6.6 1.5 0 2.9.4 4 1.1M19 14v6M16 17h6"/>`,
  people: `<circle ${STROKE} cx="9" cy="8" r="3.6"/><path ${STROKE} d="M2.5 20c.5-3.7 3.2-5.9 6.5-5.9s6 2.2 6.5 5.9"/><path ${STROKE} d="M15.5 4.6a3.6 3.6 0 0 1 0 6.8M17.5 14.4c2.2.6 3.7 2.6 4 5.6"/>`,
  star: `<path ${STROKE} d="${STAR_PATH}"/>`,
  'star-fill': `<path fill="currentColor" d="${STAR_PATH}"/>`,
  clock: `<circle ${STROKE} cx="12" cy="12" r="9.5"/><path ${STROKE} d="M12 6.8V12l3.4 2"/>`,
  recents: `<path ${STROKE} d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path ${STROKE} d="M3 4v4.5h4.5M12 7.5V12l3 2"/>`,
  voicemail: `<circle ${STROKE} cx="6.5" cy="12" r="4"/><circle ${STROKE} cx="17.5" cy="12" r="4"/><path ${STROKE} d="M6.5 16h11"/>`,
  info: `<circle ${STROKE} cx="12" cy="12" r="9.5"/><path ${STROKE} d="M12 16.5v-5"/><circle fill="currentColor" cx="12" cy="7.8" r="1.2"/>`,
  camera: `<path ${STROKE} d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.8l1.6-2.2h6.2L16.7 6h1.8A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/><circle ${STROKE} cx="12" cy="12.8" r="3.8"/>`,
  'camera-fill': `<path fill="currentColor" d="M5.5 6h1.8l1.6-2.2h6.2L16.7 6h1.8A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5v-9A2.5 2.5 0 0 1 5.5 6zm6.5 11a4.2 4.2 0 1 0 0-8.4 4.2 4.2 0 0 0 0 8.4z"/>`,
  photo: `<rect ${STROKE} x="3" y="4" width="18" height="16" rx="3"/><circle ${STROKE} cx="8.5" cy="9.5" r="1.8"/><path ${STROKE} d="M20.5 15.5l-4.8-4.8L7 19.5"/>`,
  photos: `<rect ${STROKE} x="6.5" y="3" width="15" height="13" rx="2.5"/><path ${STROKE} d="M17.5 19.5A2.5 2.5 0 0 1 15 21H5a2.5 2.5 0 0 1-2.5-2.5V9A2.5 2.5 0 0 1 4 6.8"/><path ${STROKE} d="M21.5 12.5l-3.8-3.8-6.5 6.5"/>`,
  pin: `<path ${STROKE} d="M12 21.5s-7-6.1-7-11.7a7 7 0 0 1 14 0c0 5.6-7 11.7-7 11.7z"/><circle ${STROKE} cx="12" cy="9.8" r="2.6"/>`,
  'pin-fill': `<path fill="currentColor" d="M12 22s-7.5-6.4-7.5-12.2a7.5 7.5 0 0 1 15 0C19.5 15.6 12 22 12 22zm0-9.4a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z"/>`,
  navigate: `<path fill="currentColor" d="M20.6 3.4L3.9 10.6c-.8.3-.7 1.5.1 1.7l6.7 1.6 1.6 6.7c.2.8 1.4.9 1.7.1l7.2-16.7c.3-.6-.3-1.2-.6-.6z"/>`,
  send: `<path ${STROKE} d="M21.5 2.5L10.8 13.2M21.5 2.5l-6.8 19-3.9-8.3-8.3-3.9z"/>`,
  'arrow-up': `<path ${STROKE} stroke-width="2.6" d="M12 19.5v-15M5.5 11L12 4.5l6.5 6.5"/>`,
  'arrow-down': `<path ${STROKE} d="M12 4.5v15M18.5 13L12 19.5 5.5 13"/>`,
  'arrow-up-right': `<path ${STROKE} d="M7 17L17 7M8.5 7H17v8.5"/>`,
  'arrow-down-left': `<path ${STROKE} d="M17 7L7 17M15.5 17H7V8.5"/>`,
  'arrow-left': `<path ${STROKE} d="M19.5 12h-15M11 5.5L4.5 12l6.5 6.5"/>`,
  swap: `<path ${STROKE} d="M7 3.5L3.5 7 7 10.5M3.5 7h14M17 13.5l3.5 3.5-3.5 3.5M20.5 17h-14"/>`,
  bolt: `<path fill="currentColor" d="M13.5 2L4.5 13.6h6.6l-1.1 8.4 9-11.6h-6.6z"/>`,
  'bolt-off': `<path ${STROKE} d="M13.5 2l-2.4 3.1M8.5 8.6l-4 5h6.6l-1.1 8.4 4.6-5.9M16.5 11.5l2-2.5H12M3 3l18 18"/>`,
  flip: `<path ${STROKE} d="M20 12a8 8 0 0 1-14.2 5M4 12A8 8 0 0 1 18.2 7"/><path ${STROKE} d="M18.8 3v4.3h-4.3M5.2 21v-4.3h4.3"/>`,
  lock: `<rect ${STROKE} x="5" y="10.5" width="14" height="10.5" rx="2.6"/><path ${STROKE} d="M8 10.5V7.4a4 4 0 0 1 8 0v3.1"/>`,
  'lock-fill': `<path fill="currentColor" d="M7.4 10.2V7.4a4.6 4.6 0 0 1 9.2 0v2.8h.3A2.6 2.6 0 0 1 19.5 12.8v6.6A2.6 2.6 0 0 1 16.9 22H7.1a2.6 2.6 0 0 1-2.6-2.6v-6.6a2.6 2.6 0 0 1 2.6-2.6zm2 0h5.2V7.4a2.6 2.6 0 0 0-5.2 0z"/>`,
  'lock-open': `<path fill="currentColor" d="M7.1 10.2h9.8a2.6 2.6 0 0 1 2.6 2.6v6.6a2.6 2.6 0 0 1-2.6 2.6H7.1a2.6 2.6 0 0 1-2.6-2.6v-6.6a2.6 2.6 0 0 1 2.6-2.6z"/><path ${STROKE} d="M8.4 10.2V6.6a3.6 3.6 0 0 1 7-1.2"/>`,
  bell: `<path ${STROKE} d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.6 1.8H4.4z"/><path ${STROKE} d="M10 21a2.2 2.2 0 0 0 4 0"/>`,
  'bell-fill': `<path fill="currentColor" d="M12 2.5a1.4 1.4 0 0 1 1.4 1.4v.6A6.5 6.5 0 0 1 18.5 11v5l1.8 2.1c.4.4.1 1.1-.5 1.1H4.2c-.6 0-.9-.7-.5-1.1L5.5 16v-5a6.5 6.5 0 0 1 5.1-6.5v-.6A1.4 1.4 0 0 1 12 2.5zM9.6 20.5h4.8a2.4 2.4 0 0 1-4.8 0z"/>`,
  'bell-off': `<path ${STROKE} d="M8.3 5.6A6 6 0 0 1 18 11v4M6 11v5.5l-1.6 1.8h13.4M10 21a2.2 2.2 0 0 0 4 0M3 3l18 18"/>`,
  moon: `<path fill="currentColor" d="M20.4 14.6A8.6 8.6 0 0 1 9.4 3.6a.6.6 0 0 0-.8-.7 9.4 9.4 0 1 0 12.5 12.5.6.6 0 0 0-.7-.8z"/>`,
  sun: `<circle ${STROKE} cx="12" cy="12" r="4"/><path ${STROKE} d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>`,
  'sun-fill': `<circle fill="currentColor" cx="12" cy="12" r="4.6"/><path ${STROKE} d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>`,
  airplane: `<path fill="currentColor" d="M21.2 15.6v-1.9l-7.6-4.6V4.3a1.6 1.6 0 0 0-3.2 0v4.8l-7.6 4.6v1.9l7.6-2.3v5l-2 1.5v1.5l3.6-1 3.6 1v-1.5l-2-1.5v-5z"/>`,
  wifi: `<path ${STROKE} d="M2 8.8a15 15 0 0 1 20 0M5.2 12.4a10.2 10.2 0 0 1 13.6 0M8.5 15.9a5.2 5.2 0 0 1 7 0"/><circle fill="currentColor" cx="12" cy="19.3" r="1.4"/>`,
  bluetooth: `<path ${STROKE} d="M7 7.2l10 9.6-5 4.7V2.5l5 4.7L7 16.8"/>`,
  antenna: `<rect fill="currentColor" x="3" y="15" width="3.4" height="6" rx="1"/><rect fill="currentColor" x="8.2" y="11.5" width="3.4" height="9.5" rx="1"/><rect fill="currentColor" x="13.4" y="7.5" width="3.4" height="13.5" rx="1"/><rect fill="currentColor" x="18.6" y="3" width="3.4" height="18" rx="1"/>`,
  flashlight: `<path ${STROKE} d="M8 2.5h8v3.8l-2.2 3.6V20a1.5 1.5 0 0 1-1.5 1.5h-.6A1.5 1.5 0 0 1 10.2 20V9.9L8 6.3z"/><path ${STROKE} d="M8 6.3h8M12 13v2"/>`,
  'flashlight-fill': `<path fill="currentColor" d="M7.5 2.2h9v3.5h-9zM7.5 7h9l-2.3 3.4v9.9a1.8 1.8 0 0 1-1.8 1.8h-.8a1.8 1.8 0 0 1-1.8-1.8v-9.9zm3.8 5.8v2.6h1.4v-2.6z"/>`,
  timer: `<circle ${STROKE} cx="12" cy="13.5" r="7.8"/><path ${STROKE} d="M12 9.5v4l2.6 2.4M9.5 2.5h5M12 2.5v3.2"/>`,
  stopwatch: `<circle ${STROKE} cx="12" cy="13.5" r="7.8"/><path ${STROKE} d="M12 13.5l3-3M10 2.5h4M18.6 6.4l1.4-1.4"/>`,
  alarm: `<circle ${STROKE} cx="12" cy="13" r="7.5"/><path ${STROKE} d="M12 9.5V13l2.4 1.6M4.5 3.8L2.5 5.8M19.5 3.8l2 2M7 19.5l-1.5 2M17 19.5l1.5 2"/>`,
  globe: `<circle ${STROKE} cx="12" cy="12" r="9.5"/><path ${STROKE} d="M2.5 12h19M12 2.5c2.6 2.6 3.9 5.8 3.9 9.5s-1.3 6.9-3.9 9.5c-2.6-2.6-3.9-5.8-3.9-9.5S9.4 5.1 12 2.5z"/>`,
  calculator: `<rect ${STROKE} x="5" y="2.5" width="14" height="19" rx="3"/><path ${STROKE} d="M8.5 6.5h7"/><path ${STROKE} stroke-width="2.6" d="M8.5 11h.01M12 11h.01M15.5 11h.01M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01M8.5 18h.01M12 18h.01M15.5 18h.01"/>`,
  card: `<rect ${STROKE} x="2.5" y="5" width="19" height="14" rx="3"/><path ${STROKE} d="M2.5 10h19M6.5 15h4"/>`,
  dollar: `<path ${STROKE} d="M12 2.5v19M16.5 6.5c-.7-1.4-2.4-2.3-4.5-2.3-2.6 0-4.4 1.4-4.4 3.4 0 4.8 9.3 2.4 9.3 7.5 0 2.1-2 3.6-4.9 3.6-2.3 0-4.1-1-4.9-2.6"/>`,
  envelope: `<rect ${STROKE} x="2.5" y="4.5" width="19" height="15" rx="3"/><path ${STROKE} d="M3.5 7.2l8.5 6.3 8.5-6.3"/>`,
  'envelope-fill': `<path fill="currentColor" d="M5 4.5h14A2.5 2.5 0 0 1 21.5 7v.3L12 13.9 2.5 7.3V7A2.5 2.5 0 0 1 5 4.5zM2.5 9.6l9 6.3c.3.2.7.2 1 0l9-6.3V17a2.5 2.5 0 0 1-2.5 2.5H5A2.5 2.5 0 0 1 2.5 17z"/>`,
  inbox: `<path ${STROKE} d="M21.5 12.5h-5.8l-1.8 2.8h-3.8l-1.8-2.8H2.5"/><path ${STROKE} d="M5.8 5h12.4l3.3 7.5v5A2.5 2.5 0 0 1 19 20H5a2.5 2.5 0 0 1-2.5-2.5v-5z"/>`,
  reply: `<path ${STROKE} d="M9.5 16.5L4.5 11.5l5-5M4.5 11.5h10a5 5 0 0 1 5 5v2"/>`,
  note: `<path ${STROKE} d="M9 18V5.5l11.5-2v12.5"/><circle ${STROKE} cx="6.3" cy="18" r="2.7"/><circle ${STROKE} cx="17.8" cy="16" r="2.7"/>`,
  'note-fill': `<path fill="currentColor" d="M20.5 3.2v12.6a3.3 3.3 0 1 1-1.8-2.9V7.3l-8.4 1.6v9.3a3.3 3.3 0 1 1-1.8-2.9V5.4c0-.5.3-.9.8-1l10.2-2c.5-.1 1 .3 1 .8z"/>`,
  play: `<path fill="currentColor" d="M7 4.6v14.8c0 .8.9 1.3 1.6.9l11.8-7.4c.6-.4.6-1.3 0-1.7L8.6 3.7C7.9 3.3 7 3.8 7 4.6z"/>`,
  pause: `<rect fill="currentColor" x="5.5" y="4" width="4.6" height="16" rx="1.4"/><rect fill="currentColor" x="13.9" y="4" width="4.6" height="16" rx="1.4"/>`,
  forward: `<path fill="currentColor" d="M2.5 6.4v11.2c0 .7.8 1.1 1.4.7l8.1-5.6a.9.9 0 0 0 0-1.4L3.9 5.7c-.6-.4-1.4 0-1.4.7zM12 6.4v11.2c0 .7.8 1.1 1.4.7l8.1-5.6a.9.9 0 0 0 0-1.4l-8.1-5.6c-.6-.4-1.4 0-1.4.7z"/>`,
  backward: `<path fill="currentColor" d="M21.5 6.4v11.2c0 .7-.8 1.1-1.4.7L12 12.7a.9.9 0 0 1 0-1.4l8.1-5.6c.6-.4 1.4 0 1.4.7zM12 6.4v11.2c0 .7-.8 1.1-1.4.7l-8.1-5.6a.9.9 0 0 1 0-1.4l8.1-5.6c.6-.4 1.4 0 1.4.7z"/>`,
  stop: `<rect fill="currentColor" x="5.5" y="5.5" width="13" height="13" rx="2.5"/>`,
  volume: `<path fill="currentColor" d="M11 4.5L6.3 8.5H3.5a1 1 0 0 0-1 1v5a1 1 0 0 0 1 1h2.8l4.7 4z"/><path ${STROKE} d="M15.5 8.5a5 5 0 0 1 0 7"/>`,
  cloud: `<path fill="currentColor" d="M7 19.5h10.6a4.6 4.6 0 0 0 .8-9.1 6.1 6.1 0 0 0-11.8 1.2A4 4 0 0 0 7 19.5z"/>`,
  'cloud-sun': `<circle fill="#ffd60a" cx="9" cy="8.5" r="4.2"/><path fill="currentColor" d="M8.5 20h9.4a4 4 0 0 0 .7-7.9 5.3 5.3 0 0 0-10.2 1A3.5 3.5 0 0 0 8.5 20z"/>`,
  'cloud-moon': `<path fill="#e5e5ea" d="M13 3.6a5 5 0 0 0 6.3 6.3A5.6 5.6 0 1 1 13 3.6z"/><path fill="currentColor" d="M7.5 20.5h9.4a4 4 0 0 0 .7-7.9 5.3 5.3 0 0 0-10.2 1 3.5 3.5 0 0 0 .1 6.9z"/>`,
  'cloud-rain': `<path fill="currentColor" d="M7 15.5h10.6a4.3 4.3 0 0 0 .8-8.5A5.8 5.8 0 0 0 7.2 8.2 3.7 3.7 0 0 0 7 15.5z"/><path ${STROKE} stroke="#64d2ff" d="M8 18.5l-1 2.5M12 18.5l-1 2.5M16 18.5l-1 2.5"/>`,
  'cloud-bolt': `<path fill="currentColor" d="M7 15.5h10.6a4.3 4.3 0 0 0 .8-8.5A5.8 5.8 0 0 0 7.2 8.2 3.7 3.7 0 0 0 7 15.5z"/><path fill="#ffd60a" d="M12.5 14l-3 4.5h2.4l-.9 4 3.6-5.2h-2.4l1-3.3z"/>`,
  snow: `<path ${STROKE} d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"/>`,
  fog: `<path ${STROKE} d="M4 9h16M2.5 13h19M5 17h14"/>`,
  wind: `<path ${STROKE} d="M3 8.5h11a3 3 0 1 0-3-3M3 12.5h16a3 3 0 1 1-3 3M3 16.5h7"/>`,
  drop: `<path ${STROKE} d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3z"/>`,
  thermometer: `<path ${STROKE} d="M14 14.8V4.5a2 2 0 0 0-4 0v10.3a4 4 0 1 0 4 0z"/>`,
  home: `<path ${STROKE} d="M3.5 10.5L12 3.5l8.5 7V19a1.5 1.5 0 0 1-1.5 1.5h-4.5v-6h-5v6H5A1.5 1.5 0 0 1 3.5 19z"/>`,
  'home-fill': `<path fill="currentColor" d="M11.3 2.9a1.1 1.1 0 0 1 1.4 0l8.4 7c.3.2.4.5.4.9V19.5a1.5 1.5 0 0 1-1.5 1.5h-4.8v-6.2H8.8V21H4a1.5 1.5 0 0 1-1.5-1.5v-8.7c0-.4.1-.7.4-.9z"/>`,
  grid: `<rect ${STROKE} x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect ${STROKE} x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect ${STROKE} x="3.5" y="13.5" width="7" height="7" rx="1.8"/><rect ${STROKE} x="13.5" y="13.5" width="7" height="7" rx="1.8"/>`,
  list: `<path ${STROKE} d="M9 6h11.5M9 12h11.5M9 18h11.5"/><circle fill="currentColor" cx="4.5" cy="6" r="1.4"/><circle fill="currentColor" cx="4.5" cy="12" r="1.4"/><circle fill="currentColor" cx="4.5" cy="18" r="1.4"/>`,
  tag: `<path ${STROKE} d="M3 12.2V4.5A1.5 1.5 0 0 1 4.5 3h7.7l8.8 8.8-9.2 9.2z"/><circle fill="currentColor" cx="7.8" cy="7.8" r="1.6"/>`,
  cart: `<circle fill="currentColor" cx="9" cy="20" r="1.6"/><circle fill="currentColor" cx="18" cy="20" r="1.6"/><path ${STROKE} d="M2.5 3.5h2.8l2.4 12h11.1l2-8.5H6.3"/>`,
  briefcase: `<rect ${STROKE} x="2.5" y="7" width="19" height="13.5" rx="2.6"/><path ${STROKE} d="M8 7V5.4A2 2 0 0 1 10 3.5h4a2 2 0 0 1 2 1.9V7M2.5 13h19"/>`,
  shield: `<path ${STROKE} d="M12 2.5l8 3v6c0 5.1-3.4 8.9-8 10.5-4.6-1.6-8-5.4-8-10.5v-6z"/>`,
  'shield-fill': `<path fill="currentColor" d="M12 2l8.5 3.2v6.3c0 5.4-3.6 9.4-8.5 11-4.9-1.6-8.5-5.6-8.5-11V5.2z"/>`,
  cross: `<path fill="currentColor" d="M9.5 3h5a1 1 0 0 1 1 1v4.5H20a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-4.5V20a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1v-4.5H4a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1h4.5V4a1 1 0 0 1 1-1z"/>`,
  wrench: `<path ${STROKE} d="M14.6 6.4a4.2 4.2 0 0 0-5.6 5.6l-6 6 3 3 6-6a4.2 4.2 0 0 0 5.6-5.6l-2.7 2.7-2.4-.6-.6-2.4z"/>`,
  car: `<path ${STROKE} d="M3.5 13.5L5.6 8A2.2 2.2 0 0 1 7.7 6.5h8.6A2.2 2.2 0 0 1 18.4 8l2.1 5.5v4.8a1.2 1.2 0 0 1-1.2 1.2h-1.1a1.2 1.2 0 0 1-1.2-1.2v-1h-10v1a1.2 1.2 0 0 1-1.2 1.2H4.7a1.2 1.2 0 0 1-1.2-1.2z"/><path ${STROKE} d="M3.5 13.5h17"/><circle fill="currentColor" cx="7.3" cy="15.5" r="1.2"/><circle fill="currentColor" cx="16.7" cy="15.5" r="1.2"/>`,
  plane: `<path fill="currentColor" d="M21.2 15.6v-1.9l-7.6-4.6V4.3a1.6 1.6 0 0 0-3.2 0v4.8l-7.6 4.6v1.9l7.6-2.3v5l-2 1.5v1.5l3.6-1 3.6 1v-1.5l-2-1.5v-5z"/>`,
  flame: `<path fill="currentColor" d="${FLAME_PATH}"/>`,
  hashtag: `<path ${STROKE} d="M4.5 9h15.5M4 15h15.5M10.5 3.5L8.5 20.5M15.5 3.5l-2 17"/>`,
  at: `<circle ${STROKE} cx="12" cy="12" r="3.8"/><path ${STROKE} d="M15.8 8.2v5.3a2.7 2.7 0 0 0 5.4 0V12a9.2 9.2 0 1 0-3.6 7.3"/>`,
  eye: `<path ${STROKE} d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle ${STROKE} cx="12" cy="12" r="3"/>`,
  'eye-off': `<path ${STROKE} d="M9.9 5.2A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17.5 17.5 0 0 1-2.9 3.9M6.4 6.4C3.7 8.2 2 12 2 12s3.6 7 10 7c1.9 0 3.6-.6 5-1.4M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18"/>`,
  edit: `<path ${STROKE} d="M4 20h4.2L19.4 8.8a2.6 2.6 0 0 0-3.7-3.7L4.5 16.3 4 20zM14.2 6.6l3.7 3.7"/>`,
  copy: `<rect ${STROKE} x="8.5" y="8.5" width="12" height="12" rx="2.5"/><path ${STROKE} d="M15.5 8.5V6A2.5 2.5 0 0 0 13 3.5H6A2.5 2.5 0 0 0 3.5 6v7A2.5 2.5 0 0 0 6 15.5h2.5"/>`,
  download: `<path ${STROKE} d="M12 3.5v12M7 10.5l5 5 5-5M4 20.5h16"/>`,
  logout: `<path ${STROKE} d="M9 20.5H5.5A2 2 0 0 1 3.5 18.5v-13a2 2 0 0 1 2-2H9M16 16.5l4.5-4.5L16 7.5M20.5 12H9"/>`,
  refresh: `<path ${STROKE} d="M20.5 12a8.5 8.5 0 1 1-2.5-6"/><path ${STROKE} d="M20.5 3.5v5h-5"/>`,
  sparkles: `<path fill="currentColor" d="M10 3l1.6 4.4L16 9l-4.4 1.6L10 15l-1.6-4.4L4 9l4.4-1.6zM18 13l.9 2.1L21 16l-2.1.9L18 19l-.9-2.1L15 16l2.1-.9z"/>`,
  verified: `<path fill="currentColor" d="M12 1.8l2.4 1.8 3-.1.9 2.9 2.4 1.8-1 2.8 1 2.8-2.4 1.8-.9 2.9-3-.1L12 20.2l-2.4-1.8-3 .1-.9-2.9-2.4-1.8 1-2.8-1-2.8 2.4-1.8.9-2.9 3 .1z"/><path fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M8 11.2l2.7 2.7L16 8.6"/>`,
  'x-circle': `<circle fill="currentColor" cx="12" cy="12" r="10"/><path stroke="var(--cell, #fff)" stroke-width="2.2" stroke-linecap="round" d="M15.2 8.8l-6.4 6.4M8.8 8.8l6.4 6.4"/>`,
  'check-circle': `<circle fill="currentColor" cx="12" cy="12" r="10"/><path fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="M7.5 12.3l3 3 6-6.3"/>`,
  'plus-circle': `<circle fill="currentColor" cx="12" cy="12" r="10"/><path stroke="#fff" stroke-width="2.4" stroke-linecap="round" d="M12 7.5v9M7.5 12h9"/>`,
  'minus-circle': `<circle fill="currentColor" cx="12" cy="12" r="10"/><path stroke="#fff" stroke-width="2.4" stroke-linecap="round" d="M7.5 12h9"/>`,
  block: `<circle ${STROKE} cx="12" cy="12" r="9.5"/><path ${STROKE} d="M5.3 5.3l13.4 13.4"/>`,
  chart: `<path ${STROKE} d="M3.5 3.5v17h17"/><path ${STROKE} d="M7 15l4-4.5 3 3 5.5-6.5"/>`,
  coin: `<circle ${STROKE} cx="12" cy="12" r="9.5"/><path ${STROKE} d="M14.8 9a3 3 0 0 0-2.8-1.6c-1.6 0-2.8.9-2.8 2.1 0 3 5.8 1.5 5.8 4.6 0 1.2-1.2 2.2-3 2.2a3.2 3.2 0 0 1-3-1.7M12 5.8v1.6M12 16.6v1.6"/>`,
  mask: `<path ${STROKE} d="M2.8 8c3-1.8 6.1-1.9 9.2-.8 3.1-1.1 6.2-1 9.2.8-.4 5.6-3.4 9-6.1 9-1.6 0-2.3-1.6-3.1-1.6s-1.5 1.6-3.1 1.6c-2.7 0-5.7-3.4-6.1-9z"/><path ${STROKE} d="M7 11.2l2.4.8M17 11.2l-2.4.8"/>`,
  book: `<path ${STROKE} d="M12 6.5c-1.8-1.6-4.4-2.3-8.5-2v14c4.1-.3 6.7.4 8.5 2 1.8-1.6 4.4-2.3 8.5-2v-14c-4.1-.3-6.7.4-8.5 2zM12 6.5v14"/>`,
  store: `<path ${STROKE} d="M3.5 9.5l1.6-5h13.8l1.6 5M3.5 9.5a2.8 2.8 0 0 0 5.6 0 2.9 2.9 0 0 0 5.8 0 2.8 2.8 0 0 0 5.6 0M5 12v8.5h14V12M10 20.5v-5h4v5"/>`,
  film: `<rect ${STROKE} x="3" y="3" width="18" height="18" rx="3"/><path ${STROKE} d="M7.5 3v18M16.5 3v18M3 8h4.5M3 16h4.5M16.5 8H21M16.5 16H21"/>`,
  'square-plus': `<rect ${STROKE} x="3.5" y="3.5" width="17" height="17" rx="4.5"/><path ${STROKE} d="M12 8v8M8 12h8"/>`,
  layers: `<path ${STROKE} d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5"/>`,
  filter: `<path ${STROKE} d="M4 6h16M7 12h10M10 18h4"/>`,
  location: `<path fill="currentColor" d="M20.6 3.4L3.9 10.6c-.8.3-.7 1.5.1 1.7l6.7 1.6 1.6 6.7c.2.8 1.4.9 1.7.1l7.2-16.7c.3-.6-.3-1.2-.6-.6z"/>`,
  iphone: `<rect ${STROKE} x="6" y="2.5" width="12" height="19" rx="3"/><path ${STROKE} d="M10.5 5.2h3"/>`,
  battery: `<rect ${STROKE} x="2.5" y="7" width="17" height="10" rx="2.6"/><path ${STROKE} d="M21.8 10.5v3"/><rect fill="currentColor" x="5" y="9.5" width="9" height="5" rx="1"/>`,
  rotate: `<path ${STROKE} d="M3.5 12a8.5 8.5 0 0 1 14.9-5.6M20.5 12a8.5 8.5 0 0 1-14.9 5.6"/><path ${STROKE} d="M18.5 2.5v4h-4M5.5 21.5v-4h4"/>`,
  crown: `<path fill="currentColor" d="M3 7.5l4.5 4L12 4.5l4.5 7 4.5-4-1.8 10.5H4.8z"/>`,
  gift: `<rect ${STROKE} x="3.5" y="8" width="17" height="4.5" rx="1.2"/><path ${STROKE} d="M5 12.5v7A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-7M12 8v13M12 8S10.8 3.5 8.2 3.5A2.2 2.2 0 0 0 8.2 8M12 8s1.2-4.5 3.8-4.5a2.2 2.2 0 0 1 0 4.5"/>`,
  airshare: `<circle ${STROKE} cx="12" cy="12" r="2.2"/><path ${STROKE} d="M8 16a5.6 5.6 0 0 1 0-8M16 8a5.6 5.6 0 0 1 0 8M5.2 18.8a9.6 9.6 0 0 1 0-13.6M18.8 5.2a9.6 9.6 0 0 1 0 13.6"/>`,
  smile: `<circle ${STROKE} cx="12" cy="12" r="9.5"/><path ${STROKE} d="M8 14.2a4.8 4.8 0 0 0 8 0"/><circle fill="currentColor" cx="9" cy="9.8" r="1.2"/><circle fill="currentColor" cx="15" cy="9.8" r="1.2"/>`,
  'map-fill': `<path fill="currentColor" d="M8.6 3.6l6.8 2.6 5.1-2.2c.7-.3 1.5.2 1.5 1v13.3c0 .4-.3.8-.7 1l-5.9 2.6-6.8-2.6-5.1 2.2c-.7.3-1.5-.2-1.5-1V7.2c0-.4.3-.8.7-1zm.4 2v12.1l6 2.3V7.9z"/>`,
};

/** returns an <svg> element for a glyph */
GLYPHS.gear = `<path fill="currentColor" fill-rule="evenodd" d="${gearPath(12, 12, 10.2, 8, 9, 0.5)} M12 8.4a3.6 3.6 0 1 0 0 7.2a3.6 3.6 0 1 0 0-7.2z"/>`;
GLYPHS.bag = `<path ${STROKE} d="M5 8h14l-1 12.2a1.5 1.5 0 0 1-1.5 1.3h-9A1.5 1.5 0 0 1 6 20.2z"/><path ${STROKE} d="M9 10V6.5a3 3 0 0 1 6 0V10"/>`;
GLYPHS.trend = `<path ${STROKE} d="M3 17l6-6 4 4 8-8"/><path ${STROKE} d="M15 7h6v6"/>`;
GLYPHS['trend-down'] = `<path ${STROKE} d="M3 7l6 6 4-4 8 8"/><path ${STROKE} d="M15 17h6v-6"/>`;
GLYPHS.wave = `<path ${STROKE} d="M3 12h2l2-6 3 12 3-9 2 5 2-2h4"/>`;
GLYPHS.radio = `<rect ${STROKE} x="3" y="8" width="18" height="12" rx="3"/><path ${STROKE} d="M7 8l10-4"/><circle ${STROKE} cx="15.5" cy="14" r="2.5"/><path ${STROKE} d="M6.5 12.5h4M6.5 15.5h4"/>`;
GLYPHS.flag = `<path ${STROKE} d="M5 21V4M5 4h11l-2 4 2 4H5"/>`;
GLYPHS.key = `<circle ${STROKE} cx="8" cy="15" r="4"/><path ${STROKE} d="M11 12l9-9M16 7l3 3M14 9l2 2"/>`;
GLYPHS.reply2 = `<path ${STROKE} d="M10 5L4 11l6 6"/><path ${STROKE} d="M4 11h9a7 7 0 0 1 7 7v1"/>`;
GLYPHS.archive = `<rect ${STROKE} x="3" y="4" width="18" height="5" rx="1.5"/><path ${STROKE} d="M5 9v9.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V9M10 13h4"/>`;
GLYPHS.fire = `<path fill="currentColor" d="${FLAME_PATH}"/>`;
GLYPHS.cigarette = `<rect ${STROKE} x="2" y="14" width="16" height="4" rx="1"/><path ${STROKE} d="M13 14v4M21 14v4M18 3c0 1.6-1.4 2-1.4 3.4S18 8.6 18 10M21.5 3.5c0 1.4-1 1.8-1 3s1 1.7 1 3"/>`;
GLYPHS.paperplane = `<path ${STROKE} d="M21 3L10 14M21 3l-7 18-4-7-7-4z"/>`;
GLYPHS.calendar = `<rect ${STROKE} x="3.5" y="5" width="17" height="15.5" rx="3"/><path ${STROKE} d="M3.5 10h17M8 3v4M16 3v4"/>`;

function icon(name, cls, size) {
  const span = document.createElement('span');
  span.innerHTML = `<svg viewBox="0 0 24 24"${size ? ` width="${size}" height="${size}"` : ''}${cls ? ` class="${cls}"` : ''}>${GLYPHS[name] || GLYPHS.info}</svg>`;
  return span.firstChild;
}
function iconHTML(name, size) {
  return `<svg viewBox="0 0 24 24"${size ? ` width="${size}" height="${size}"` : ''}>${GLYPHS[name] || ''}</svg>`;
}

/* ---------------------------------------------------- procedural shapes */
function gearPath(cx, cy, rOut, rIn, teeth, toothWidth = 0.5) {
  const pts = [];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const a1 = a - step * toothWidth * 0.5;
    const a2 = a + step * toothWidth * 0.5;
    const a3 = a + step * 0.5 - step * toothWidth * 0.32;
    const a0 = a - step * 0.5 + step * toothWidth * 0.32;
    pts.push([a0, rIn], [a1, rOut], [a2, rOut], [a3, rIn]);
  }
  return 'M' + pts.map(([a, r]) => `${(cx + Math.cos(a) * r).toFixed(2)},${(cy + Math.sin(a) * r).toFixed(2)}`).join('L') + 'Z';
}

/* ------------------------------------------------------- app icon art */
const W = (d, fill = '#fff') => `<svg viewBox="0 0 24 24"><path fill="${fill}" d="${d}"/></svg>`;

const APP_ICONS = {
  phone: { bg: 'linear-gradient(180deg,#65f283,#0fbe3c)', svg: W(PHONE_PATH) },
  messages: { bg: 'linear-gradient(180deg,#65f283,#0fbe3c)', svg: W(BUBBLE_PATH) },
  camera: {
    bg: 'linear-gradient(180deg,#eeeef0,#b5b5bb)',
    full: `<svg viewBox="0 0 100 100"><rect x="13" y="31" width="74" height="47" rx="11" fill="#2c2c2e"/><path d="M35 31l4.5-8.5h21L65 31z" fill="#2c2c2e"/><circle cx="50" cy="54.5" r="17.5" fill="#48484a"/><circle cx="50" cy="54.5" r="13" fill="#0d0d0f"/><circle cx="50" cy="54.5" r="7.5" fill="#1c2c4e"/><circle cx="46.5" cy="51" r="3" fill="#fff" opacity=".55"/><circle cx="75" cy="40" r="3.4" fill="#ffd60a"/></svg>`,
  },
  photos: {
    bg: '#ffffff',
    full: `<svg viewBox="0 0 100 100"><g style="mix-blend-mode:multiply">${['#ff9f0a', '#ffd60a', '#a3e05a', '#30d158', '#40c8e0', '#5e5ce6', '#bf5af2', '#ff375f'].map((c, i) => `<rect x="41" y="12" width="18" height="34" rx="9" fill="${c}" opacity=".88" transform="rotate(${i * 45} 50 50) translate(5 0)"/>`).join('')}</g></svg>`,
  },
  settings: {
    bg: 'linear-gradient(180deg,#a8a8ad,#6a6a70)',
    full: `<svg viewBox="0 0 100 100"><path d="${gearPath(50, 50, 40, 33.5, 22, 0.52)}" fill="#3a3a3c"/><circle cx="50" cy="50" r="30" fill="#8e8e93"/><circle cx="50" cy="50" r="27" fill="#d1d1d6"/><path d="${gearPath(50, 50, 22, 16.5, 12, 0.5)}" fill="#636366"/><circle cx="50" cy="50" r="10" fill="#d1d1d6"/><circle cx="50" cy="50" r="6" fill="#636366"/></svg>`,
  },
  appstore: {
    bg: 'linear-gradient(180deg,#1ec8fd,#1a73f4)',
    svg: `<svg viewBox="0 0 24 24"><path fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" d="M9.2 6.5l5.9 10.2M14.8 6.5L8.9 16.7M6 13.6h12"/><path fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" d="M5.2 17.5l.9-1.5M18.8 17.5l-.9-1.5"/></svg>`,
  },
  mail: {
    bg: 'linear-gradient(180deg,#3fc2ff,#1767f2)',
    svg: `<svg viewBox="0 0 24 24"><rect x="2.3" y="5" width="19.4" height="14" rx="2.3" fill="#fff"/><path d="M3 6l9 7.2L21 6" fill="none" stroke="#2577f4" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
  },
  wallet: {
    bg: 'linear-gradient(180deg,#1f1f21,#000)',
    full: `<svg viewBox="0 0 100 100"><rect x="17" y="20" width="66" height="38" rx="7" fill="#30d158"/><rect x="17" y="29" width="66" height="38" rx="7" fill="#ffd60a"/><rect x="17" y="38" width="66" height="38" rx="7" fill="#ff9f0a"/><rect x="17" y="47" width="66" height="38" rx="7" fill="#ff453a"/><path d="M14 55h24c4.5 0 6 6.5 12 6.5s7.5-6.5 12-6.5h24v22a7 7 0 0 1-7 7H21a7 7 0 0 1-7-7z" fill="#3a3a3c"/></svg>`,
  },
  notes: {
    bg: '#ffffff',
    full: `<svg viewBox="0 0 100 100"><defs><linearGradient id="ng" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe066"/><stop offset="1" stop-color="#ffcc1a"/></linearGradient></defs><rect width="100" height="30" fill="url(#ng)"/>${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => `<circle cx="${6 + i * 8.8}" cy="30" r="1.3" fill="#c9c9cf"/>`).join('')}<path d="M10 49h80M10 64h80M10 79h80" stroke="#d6d6db" stroke-width="2"/></svg>`,
  },
  calculator: {
    bg: 'linear-gradient(180deg,#3a3a3c,#141415)',
    full: `<svg viewBox="0 0 100 100"><rect x="18" y="18" width="29" height="29" rx="9" fill="#a5a5aa"/><rect x="53" y="18" width="29" height="29" rx="9" fill="#ff9f0a"/><rect x="18" y="53" width="29" height="29" rx="9" fill="#5b5b5f"/><rect x="53" y="53" width="29" height="29" rx="9" fill="#ff9f0a"/><path d="M26 32.5h13" stroke="#1c1c1e" stroke-width="4" stroke-linecap="round"/><path d="M67.5 26v13M61 32.5h13" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M27.5 62l10 10M37.5 62l-10 10" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M61 64.5h13M61 71h13" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>`,
  },
  clock: { bg: '#000', clock: true },
  weather: {
    bg: 'linear-gradient(180deg,#1b84ee,#69c0ff)',
    full: `<svg viewBox="0 0 100 100"><circle cx="40" cy="40" r="15" fill="#ffd60a"/><path d="M36 76h34a12 12 0 0 0 1.6-23.9A17 17 0 0 0 39 56.3 10 10 0 0 0 36 76z" fill="#fff"/></svg>`,
  },
  maps: {
    bg: '#e8e2d2',
    full: `<svg viewBox="0 0 100 100"><rect width="100" height="100" fill="#efe9db"/><path d="M0 64c18-4 26 6 40 12s18 24 18 24H0z" fill="#7cc4f5"/><path d="M60 0h40v38c-12 2-22-4-28-12S60 0 60 0z" fill="#a9dc8b"/><path d="M-5 30L105 74" stroke="#fff" stroke-width="13"/><path d="M-5 30L105 74" stroke="#ffcf3f" stroke-width="7"/><path d="M28 -5L48 105" stroke="#fff" stroke-width="6"/><path d="M78 -5L64 105" stroke="#fff" stroke-width="4"/><path d="M71 24c0-7 5.4-12 12-12s12 5 12 12c0 9-12 20-12 20S71 33 71 24z" fill="#ff3b30"/><circle cx="83" cy="24" r="4.5" fill="#fff"/></svg>`,
  },
  services: {
    bg: 'linear-gradient(180deg,#8a86ff,#4a43d6)',
    svg: `<svg viewBox="0 0 24 24"><path fill="#fff" d="M10 3h4a2.2 2.2 0 0 1 2.2 2.2V6.5h3.3A2.5 2.5 0 0 1 22 9v3.4H2V9a2.5 2.5 0 0 1 2.5-2.5h3.3V5.2A2.2 2.2 0 0 1 10 3zm-.4 3.5h4.8V5.3a.4.4 0 0 0-.4-.4h-4a.4.4 0 0 0-.4.4zM2 13.8h8.3v1a1.7 1.7 0 0 0 3.4 0v-1H22v4.7a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 18.5z"/></svg>`,
  },
  music: { bg: 'linear-gradient(180deg,#ff6987,#f8233d)', svg: `<svg viewBox="0 0 24 24">${GLYPHS['note-fill'].replace('currentColor', '#fff')}</svg>` },
  chirp: {
    bg: 'linear-gradient(160deg,#5ccaff,#1784ef)',
    svg: `<svg viewBox="0 0 24 24"><path fill="#fff" d="M4 6.5C4 4.6 5.6 3 7.5 3h9C18.4 3 20 4.6 20 6.5v7c0 1.9-1.6 3.5-3.5 3.5H12l-4.6 3.6c-.5.4-1.2 0-1.2-.6V17h-.2A2 2 0 0 1 4 15z"/><path fill="none" stroke="#1d8ef0" stroke-width="1.8" stroke-linecap="round" d="M8.5 11c1.2-1.6 2.4-1.6 3.5 0s2.3 1.6 3.5 0"/></svg>`,
  },
  pixly: {
    bg: 'linear-gradient(150deg,#22d3ee 0%,#6366f1 55%,#c026d3 100%)',
    svg: `<svg viewBox="0 0 24 24"><rect x="3.2" y="3.2" width="17.6" height="17.6" rx="5.2" fill="none" stroke="#fff" stroke-width="2"/><path d="M3.8 16l4.6-4.6 3.8 3.8 2.6-2.6 5.4 5.4" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><circle cx="15.6" cy="8.4" r="1.8" fill="#fff"/></svg>`,
  },
  vibe: {
    bg: 'linear-gradient(180deg,#18181b,#050505)',
    svg: `<svg viewBox="0 0 24 24"><path d="M8.6 5.4v13.2l10.4-6.6z" fill="#ff3d9a" transform="translate(-1 .8)"/><path d="M8.6 5.4v13.2l10.4-6.6z" fill="#3df5ff" transform="translate(1 -.8)"/><path d="M8.6 5.4v13.2l10.4-6.6z" fill="#fff" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg>`,
  },
  flame: { bg: 'linear-gradient(180deg,#ff8a5b,#ff2e6a)', svg: W(FLAME_PATH) },
  pages: {
    bg: 'linear-gradient(180deg,#ffdc55,#ffb300)',
    svg: `<svg viewBox="0 0 24 24"><path fill="#1c1c1e" d="M12 6.2C10 4.6 7.2 4 3 4.3c-.6 0-1 .5-1 1v12.6c0 .6.5 1 1.1 1 4-.2 6.6.4 8.4 1.9h1c1.8-1.5 4.4-2.1 8.4-1.9.6 0 1.1-.4 1.1-1V5.3c0-.5-.4-1-1-1-4.2-.3-7 .3-9 1.9zm-.8 12C9.4 17 7 16.5 3.8 16.6V6c3.4-.1 5.7.5 7.4 1.8zm1.6 0V7.8c1.7-1.3 4-1.9 7.4-1.8v10.6c-3.2-.1-5.6.4-7.4 1.6z"/></svg>`,
  },
  market: {
    bg: 'linear-gradient(180deg,#ffa34d,#ff5233)',
    svg: `<svg viewBox="0 0 24 24"><path fill="#fff" d="M4.7 3h14.6l1.9 5.4c.5 1.6-.6 3.3-2.3 3.4-1.1.1-2.1-.5-2.6-1.4-.5.9-1.5 1.5-2.5 1.5s-2-.6-2.5-1.5c-.5.9-1.5 1.5-2.5 1.5s-2-.6-2.5-1.4c-.5.9-1.5 1.5-2.6 1.4-1.7-.1-2.8-1.8-2.3-3.4zM4.5 13.4c.8.2 1.6.2 2.4-.1.6.2 1.2.3 1.8.3.9 0 1.7-.2 2.4-.6.7.4 1.5.6 2.4.6s1.7-.2 2.4-.6c.7.4 1.5.6 2.4.6.6 0 1.2-.1 1.8-.3.8.3 1.6.3 2.4.1V19a2 2 0 0 1-2 2h-4.4v-4.6h-4.8V21H6.5a2 2 0 0 1-2-2z"/></svg>`,
  },
  crypto: {
    bg: 'linear-gradient(160deg,#20294f,#090c1d)',
    svg: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#f7b731"/><circle cx="12" cy="12" r="6.8" fill="none" stroke="#c98a10" stroke-width="1.2"/><path d="M7.6 14.2l2.8-3 2.2 2 3.8-4.4M14 8.8h2.4v2.4" fill="none" stroke="#3a2a00" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  },
  shadow: {
    bg: 'linear-gradient(180deg,#1d1f1d,#020302)',
    svg: `<svg viewBox="0 0 24 24"><path fill="#30d158" d="M12 2.5c-4.6 0-8 3.6-8 8.3 0 2.6.9 4.6 2.2 6.3l-.7 3.4c-.1.5.3.9.8.7L9.6 20c.8.3 1.6.4 2.4.4s1.6-.1 2.4-.4l3.3 1.2c.5.2.9-.2.8-.7l-.7-3.4c1.3-1.7 2.2-3.7 2.2-6.3 0-4.7-3.4-8.3-8-8.3z"/><path fill="#020302" d="M7.4 11.3c1.3-.6 2.9-.5 3.8.6-.9 1.4-2.8 1.8-3.8-.6zM16.6 11.3c-1.3-.6-2.9-.5-3.8.6.9 1.4 2.8 1.8 3.8-.6z"/></svg>`,
  },
};

const CLOCK_TICKS = Array.from({ length: 12 }, (_, i) => {
  const a = (i * 30 * Math.PI) / 180;
  const r1 = i % 3 === 0 ? 37 : 39, r2 = 43;
  return `<line x1="${50 + Math.sin(a) * r1}" y1="${50 - Math.cos(a) * r1}" x2="${50 + Math.sin(a) * r2}" y2="${50 - Math.cos(a) * r2}" stroke="#1c1c1e" stroke-width="${i % 3 === 0 ? 2.6 : 1.6}" stroke-linecap="round"/>`;
}).join('');

/** builds an app icon element */
function appIcon(id, size = '') {
  const def = APP_ICONS[id] || { bg: 'linear-gradient(180deg,#8e8e93,#636366)', svg: iconHTML('grid') };
  const el = h('div.app-icon' + (size ? '.' + size : ''), { style: { background: def.bg } });
  if (def.clock) {
    el.innerHTML = `<div class="clock-face"><svg viewBox="0 0 100 100">${CLOCK_TICKS}
      <line class="ch" x1="50" y1="54" x2="50" y2="28" stroke="#1c1c1e" stroke-width="5" stroke-linecap="round"/>
      <line class="cm" x1="50" y1="56" x2="50" y2="15" stroke="#1c1c1e" stroke-width="3.6" stroke-linecap="round"/>
      <line class="cs" x1="50" y1="60" x2="50" y2="12" stroke="#ff9500" stroke-width="1.6" stroke-linecap="round"/>
      <circle cx="50" cy="50" r="3.2" fill="#ff9500"/></svg></div>`;
    el.classList.add('live-clock');
    updateClockIcon(el);
  } else if (def.full) {
    el.innerHTML = def.full.replace('<svg ', '<svg style="width:100%;height:100%" ');
  } else {
    el.innerHTML = def.svg;
  }
  return el;
}

function updateClockIcon(el, date) {
  const d = date || (typeof OS !== 'undefined' ? OS.now() : new Date());
  const s = d.getSeconds(), m = d.getMinutes() + s / 60, hh = (d.getHours() % 12) + m / 60;
  const set = (cls, deg) => { const l = el.querySelector(cls); if (l) l.setAttribute('transform', `rotate(${deg} 50 50)`); };
  set('.ch', hh * 30);
  set('.cm', m * 6);
  set('.cs', s * 6);
}

/** iOS settings style square icon */
function sqIcon(glyph, color) {
  return h('div.sq-icon', { style: { background: color }, html: iconHTML(glyph) });
}
