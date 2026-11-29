// The app's theme: one constant object, used by the main process (window background,
// translucency, blur, light/dark) and sent to the renderer, where renderer/lib/theme.js turns it
// into CSS variables, terminal options and the editor theme. Edit the values here to restyle Pino.
//
// Colours come in two schemes, picked in Settings → Appearance:
//   green   — Pino's original teal surfaces, mint accent and muted ANSI palette (the default)
//   neutral — near-black, neutral greys and a slightly cooler mint
// Everything else (fonts, padding, opacity) is shared. The top-level colour fields are the default
// scheme, so the main process (window background, vibrancy) can read them synchronously.
const GREEN = Object.freeze({
  background: '#121f1d',
  foreground: '#dde5e0',
  selectionBackground: '#4d4d4d',
  selectionForeground: '#ffffff',
  cursor: '#3ec195',
  cursorText: '#1b1f28',
  // ANSI colours 0–15; also the source of the syntax, status and diff colours
  ansi: Object.freeze([
    '#333333', '#ab7d7d', '#83aa7c', '#c0b283', '#77beb4', '#c993b5', '#7ebdae', '#dde5e0',
    '#4a4a4a', '#9d6d6d', '#78b573', '#d0c191', '#6ba89f', '#8c9f87', '#88bdaa', '#ecf4ef',
  ]),
  activeBorder: '#3ec195', // the accent colour
  inactiveBorder: '#1c2926',
  urlColor: '#88bdaa',
});

const NEUTRAL = Object.freeze({
  background: '#0b0c0d',
  foreground: '#e7e7e7',
  selectionBackground: '#2c3a36',
  selectionForeground: '#ffffff',
  cursor: '#63c9a8',
  cursorText: '#0b0c0d',
  ansi: Object.freeze([
    '#333637', '#ab7d7d', '#83aa7c', '#c0b283', '#77beb4', '#c993b5', '#7ebdae', '#dde3e0',
    '#4d5152', '#9d6d6d', '#78b573', '#d0c191', '#6ba89f', '#8c9f87', '#88bdaa', '#ecf2ef',
  ]),
  activeBorder: '#63c9a8',
  inactiveBorder: '#1e2122',
  urlColor: '#88bdaa',
});

module.exports = Object.freeze({
  // Terminal and code font (falls back through renderer/lib/theme.js's font stack if not installed)
  fontFamily: 'FiraCode Nerd Font Mono',
  symbolFont: 'JetBrainsMono Nerd Font', // glyph fallback for icons in prompts
  fontSize: 14,
  cellHeight: 1.15, // line height, as a multiple of the font's

  ...GREEN, // the default scheme (window background, native theme)
  schemes: Object.freeze({ green: GREEN, neutral: NEUTRAL }),
  defaultScheme: 'green',

  cursorShape: 'block', // block | underline | bar
  cursorBlink: false,

  opacity: 1, // below 1: translucent window over a native blur (changing 1 ↔ <1 needs a restart)
  blur: 0,
  scrollback: 20000,
  padding: Object.freeze([6, 12, 8, 12]), // terminal padding: top, right, bottom, left (px)
  inactiveTextAlpha: 0.5,
  optionAsAlt: true, // ⌥ acts as Meta in terminals
});
