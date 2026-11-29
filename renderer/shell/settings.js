/* global deck, S, views, terms, AppTheme */
'use strict';

// ---------- Settings (⌘,) ----------
// One full-window page: section list on the left, grouped rows on the right. Everything here has a
// real effect and is stored per machine in localStorage (`deck.settings`) — the app theme in
// main/app-theme.js stays the source of truth for the defaults.
const AppSettings = (() => {
  const KEY = 'deck.settings';
  const SWATCHES = [
    { id: 'theme', name: 'Match the colour scheme', hex: null },
    { id: 'mint', name: 'Mint', hex: '#63c9a8' },
    { id: 'sky', name: 'Sky', hex: '#7aa7dd' },
    { id: 'violet', name: 'Violet', hex: '#a89bea' },
    { id: 'amber', name: 'Amber', hex: '#d6ad6b' },
    { id: 'rose', name: 'Rose', hex: '#d98f9c' },
  ];
  const DEFAULTS = {
    scheme: 'green', // green | neutral
    accent: 'theme', // theme | green | mint | sky | violet | amber | rose
    icon: 'forest', // app-icons/<id>.png
    zoom: 100,
    terminalFontSize: 0, // 0 → the theme's size
    cursorShape: '', // '' → the theme's cursor
    cursorBlink: null, // null → the theme's blink
    scrollback: 0, // 0 → the theme's scrollback
    restoreTabs: true,
    toolbarApps: [], // ids from DeckApps.list shown in the workspace toolbar
    reduceMotion: false,
  };
  const SECTIONS = [
    { id: 'general', name: 'General', icon: 'sliders' },
    { id: 'appearance', name: 'Appearance', icon: 'palette' },
    { id: 'terminal', name: 'Terminal', icon: 'terminal-window' },
    { id: 'notifications', name: 'Notifications', icon: 'bell' },
    { id: null },
    { id: 'shortcuts', name: 'Shortcuts', icon: 'keyboard' },
    { id: 'about', name: 'About', icon: 'info' },
  ];
  const SHORTCUTS = [
    ['New worktree', ['⌘', 'N']],
    ['Command menu', ['⌘', 'K']],
    ['Go to file', ['⌘', 'P']],
    ['Search in files', ['⌘⇧', 'F']],
    ['Review changes', ['⌘⇧', 'D']],
    ['Explore files', ['⌘⇧', 'E']],
    ['New tab', ['⌘', 'T']],
    ['Close tab', ['⌘', 'W']],
    ['Reopen closed tab', ['⌘⇧', 'T']],
    ['Next / previous tab', ['⌃', 'Tab']],
    ['Terminal shell', ['⌘', '`']],
    ['Restart Claude', ['⌘⇧', 'R']],
    ['Next worktree needing attention', ['⌘', 'J']],
    ['Switch worktree', ['⌘', '1–9']],
    ['Hide sidebar', ['⌘', 'B']],
    ['Settings', ['⌘', ',']],
  ];

  const ICON_IDS = ['forest', 'ink', 'sage', 'mono'];
  const ICONS = [
    { id: 'forest', name: 'Forest' },
    { id: 'ink', name: 'Ink' },
    { id: 'sage', name: 'Sage' },
    { id: 'mono', name: 'Mono' },
  ];
  const iconId = (id) => (ICON_IDS.includes(id) ? id : ICON_IDS[0]);
  const iconSrc = (id) => `assets/app-icons/${iconId(id)}-512.png`;

  let prefs = { ...DEFAULTS, ...store.json(KEY, {}) };
  let root = null;
  let section = 'general';

  const get = (k) => prefs[k];
  const save = () => store.setJson(KEY, prefs);
  // The accent a scheme comes with (used by the "Match the colour scheme" swatch).
  const schemeAccent = () => AppTheme.current?.schemes?.[prefs.scheme]?.activeBorder || AppTheme.current?.activeBorder || '#63c9a8';
  const accentHex = () => {
    const s = SWATCHES.find((a) => a.id === prefs.accent);
    return s?.hex || null;
  };

  // ---------- applying preferences ----------
  function applyTerminals() {
    const base = AppTheme.termOptions();
    if (!base.theme) return; // called before the main process sent the theme
    for (const entry of terms.values()) {
      const o = entry.term.options;
      o.fontSize = prefs.terminalFontSize || base.fontSize;
      o.cursorStyle = prefs.cursorShape || base.cursorStyle;
      o.cursorBlink = prefs.cursorBlink ?? base.cursorBlink;
      o.scrollback = prefs.scrollback || base.scrollback;
      o.theme = base.theme;
      fitTerm(entry);
    }
  }

  // The Dock icon follows the choice; the main process keeps it for the next launch too.
  let appliedIcon = null;
  function applyIcon() {
    const id = iconId(prefs.icon);
    if (id === appliedIcon) return;
    appliedIcon = id;
    deck.setAppIcon?.(id);
    deck.setSetting?.('icon', id)?.catch?.(() => {});
  }

  function apply() {
    AppTheme.restyle({ scheme: prefs.scheme, accent: accentHex() });
    document.body.classList.toggle('no-motion', !!prefs.reduceMotion);
    deck.setZoom?.((prefs.zoom || 100) / 100);
    applyTerminals();
    applyIcon();
  }

  function set(k, v) {
    prefs[k] = v;
    save();
    if (k === 'toolbarApps') refreshQuickApps(); // repaint the toolbars behind the settings page
    apply();
    render();
  }
  // The agent CLI lives in state.json (the main process needs it when it spawns the PTY).
  async function setAgent(agent) {
    S.settings = { ...(S.settings || {}), agent };
    try {
      await deck.setSetting('agent', agent);
    } catch {
      /* keep the local value; the next launch syncs from state.json */
    }
    for (const view of views.values()) renderStrip(view); // tab titles follow the CLI
    scheduleSidebar();
    render();
  }
  function resetAll() {
    prefs = { ...DEFAULTS };
    save();
    apply();
    render();
  }
  // Wipes state.json, the saved app data and the preferences in the main process, then restarts.
  async function resetApp() {
    try {
      await deck.resetApp();
    } catch {
      /* the app is restarting */
    }
  }

  // ---------- controls ----------
  function row(title, sub, control) {
    return h(
      'div',
      { class: 's-row' },
      h('div', { class: 's-row-text' }, h('div', { class: 's-row-title' }, title), sub ? h('div', { class: 's-row-sub' }, sub) : null),
      h('div', { class: 's-row-control' }, control),
    );
  }
  function card(...children) {
    return h('div', { class: 'settings-card' }, children);
  }
  function sectionCard(title, ...children) {
    return card(title ? h('div', { class: 'settings-card-title' }, title) : null, ...children);
  }
  function toggle(on, onChange) {
    return h('button', {
      class: `s-toggle${on ? ' on' : ''}`,
      role: 'switch',
      'aria-checked': String(!!on),
      onclick: () => onChange(!on),
    });
  }
  function select(value, options, onChange) {
    const s = h('select', { class: 's-select', onchange: (e) => onChange(e.target.value) }, options.map(([v, label]) => h('option', { value: v }, label)));
    s.value = String(value);
    return h('span', { class: 's-select-wrap' }, s);
  }
  function seg(value, options, onChange) {
    return h(
      'div',
      { class: 's-seg', role: 'group' },
      options.map(([v, label]) => h('button', { class: `s-seg-btn${String(v) === String(value) ? ' on' : ''}`, onclick: () => onChange(v) }, label)),
    );
  }
  function stepper(value, min, max, step, onChange, format = (v) => String(v)) {
    return h(
      'div',
      { class: 's-step' },
      h('button', { class: 's-step-btn', title: 'Smaller', disabled: value <= min, onclick: () => onChange(value - step) }, icon('minus')),
      h('span', { class: 's-step-v' }, format(value)),
      h('button', { class: 's-step-btn', title: 'Larger', disabled: value >= max, onclick: () => onChange(value + step) }, icon('plus')),
    );
  }
  function iconPicker(value, onChange) {
    const current = iconId(value);
    return h(
      'div',
      { class: 's-icons', role: 'group', 'aria-label': 'App icon' },
      ICONS.map((c) =>
        h(
          'button',
          {
            class: `s-icon${c.id === current ? ' on' : ''}`,
            title: c.name,
            'aria-label': c.name,
            onclick: () => onChange(c.id),
          },
          h('img', { src: iconSrc(c.id), alt: '', width: '34', height: '34' }),
        ),
      ),
    );
  }
  function swatches(value, onChange) {
    return h(
      'div',
      { class: 's-swatches' },
      SWATCHES.map((a) =>
        h('button', {
          class: `s-swatch${a.id === value ? ' on' : ''}`,
          title: a.name,
          'aria-label': a.name,
          style: `--sw:${a.hex || schemeAccent()}`,
          onclick: () => onChange(a.id),
        }),
      ),
    );
  }
  function button(label, onclick, cls = '') {
    return h('button', { class: `s-btn ${cls}`.trim(), onclick }, label);
  }

  // ---------- toolbar quick apps ----------
  const toolbarApps = () => prefs.toolbarApps || [];
  function setToolbarApp(id, on) {
    const ids = new Set(toolbarApps());
    if (on) ids.add(id);
    else ids.delete(id);
    // Keep registry order, so the toolbar reads the same as the New tab page and this list.
    set('toolbarApps', window.DeckApps.list.map((a) => a.id).filter((x) => ids.has(x)));
  }
  function appTitle(a) {
    return h('span', { class: 's-row-title-app' }, h('i', { class: `ph ph-${a.icon}`, 'aria-hidden': 'true' }), a.name);
  }

  // ---------- sections ----------
  const BODY = {
    general: () => [
      sectionCard(
        'Agent',
        row(
          'Coding agent',
          'Which CLI a worktree’s agent tab runs: Claude Code (live status from its hooks) or OpenCode. It applies the next time an agent starts — restart the running one with ⌘⇧R.',
          seg(S.settings?.agent || 'claude', [
            ['claude', 'Claude Code'],
            ['opencode', 'OpenCode'],
          ], setAgent),
        ),
      ),
      sectionCard(
        'Workspace',
        row(
          'Restore tabs when a worktree opens',
          'Reopen the tabs that were open last time. Turn this off to always start on the agent tab.',
          toggle(get('restoreTabs'), (v) => set('restoreTabs', v)),
        ),
      ),
      sectionCard(
        'Toolbar',
        ...window.DeckApps.list.map((a) =>
          row(appTitle(a), a.desc, toggle(toolbarApps().includes(a.id), (on) => setToolbarApp(a.id, on))),
        ),
        h('div', { class: 's-note' }, 'Picked apps get an icon in every workspace toolbar, next to the branch and change count. Click one to open it as a tab.'),
      ),
      sectionCard(
        'Window',
        row(
          'Sidebar width',
          'Drag the sidebar’s edge to resize it, or reset it to the default width.',
          button('Reset', () => resetSidebarWidth()),
        ),
        row('Reset all settings', 'Every preference on this page goes back to its default.', button('Reset all', resetAll, 'danger')),
      ),
      sectionCard(
        'Reset',
        row(
          'Reset app',
          'Delete every workspace, repository, saved item and preference, then restart from scratch. Worktrees on disk are kept unless you tick the box in the confirmation.',
          button('Reset app…', resetApp, 'danger'),
        ),
      ),
    ],
    appearance: () => [
      sectionCard(
        'App',
        row('App icon', 'Used in the Dock, on the empty screen and here.', iconPicker(get('icon'), (v) => set('icon', v))),
      ),
      sectionCard(
        'Theme',
        row(
          'Colour scheme',
          'Pino Green keeps the original teal surfaces and palette; Neutral black is the quieter grey one.',
          select(
            get('scheme'),
            [
              ['green', 'Pino Green'],
              ['neutral', 'Neutral black'],
            ],
            (v) => set('scheme', v),
          ),
        ),
        row('Accent colour', 'Used for selections, toggles, the terminal cursor and running agents. The first swatch follows the colour scheme.', swatches(get('accent'), (v) => set('accent', v))),
        row(
          'Interface scale',
          'Make text and controls larger across the whole app.',
          select(
            get('zoom'),
            [
              [90, '90%'],
              [100, '100%'],
              [110, '110%'],
              [120, '120%'],
            ],
            (v) => set('zoom', Number(v)),
          ),
        ),
        row('Reduce motion', 'Turn off the agent pulse and the rest of the app’s animations.', toggle(get('reduceMotion'), (v) => set('reduceMotion', v))),
      ),
    ],
    terminal: () => {
      const base = AppTheme.termOptions();
      const fontSize = prefs.terminalFontSize || base.fontSize;
      return [
        sectionCard(
          'Text',
          row(
            'Font size',
            'Terminal text and line height. Applies to every open terminal.',
            stepper(fontSize, 11, 20, 1, (v) => set('terminalFontSize', Math.min(20, Math.max(11, v))), (v) => `${v}px`),
          ),
          row(
            'Scrollback',
            'How much output each terminal keeps in memory.',
            select(
              prefs.scrollback || 0,
              [
                [0, 'Default'],
                [5000, '5,000 lines'],
                [20000, '20,000 lines'],
                [50000, '50,000 lines'],
                [100000, '100,000 lines'],
              ],
              (v) => set('scrollback', Number(v)),
            ),
          ),
        ),
        sectionCard(
          'Cursor',
          row(
            'Shape',
            'The terminal caret.',
            seg(prefs.cursorShape || 'block', [
              ['block', 'Block'],
              ['bar', 'Bar'],
              ['underline', 'Underline'],
            ], (v) => set('cursorShape', v)),
          ),
          row('Blink', 'Pulse the caret while the terminal is focused.', toggle(prefs.cursorBlink ?? base.cursorBlink, (v) => set('cursorBlink', v))),
        ),
      ];
    },
    notifications: () => [
      sectionCard(
        'Agent notifications',
        row(
          'Desktop notifications',
          'Pino notifies you when an agent finishes or needs input, and when a task falls due. macOS decides how they appear.',
          button('Open System Settings', () => deck.openExternal('x-apple.systempreferences:com.apple.preference.notifications')),
        ),
        h('div', { class: 's-note' }, 'Notifications are silent while the window is focused on the agent that sent them, so you only see the ones that need you.'),
      ),
    ],
    shortcuts: () => [
      card(
        h(
          'div',
          { class: 's-list' },
          SHORTCUTS.map(([label, keys]) =>
            h('div', { class: 's-shortcut' }, h('span', {}, label), h('span', { class: 's-keys' }, keys.map((k) => h('kbd', {}, k)))),
          ),
        ),
      ),
    ],
    about: () => [
      card(
        h(
          'div',
          { class: 's-about-mark' },
          h('img', { src: iconSrc(get('icon')), alt: '', width: '52', height: '52' }),
          h('div', {}, h('div', { class: 's-about-name' }, 'Pino'), h('div', { class: 's-about-sub' }, 'Several Claude Code agents, side by side.')),
        ),
        h(
          'div',
          { class: 's-kv' },
          h('span', {}, 'Version'),
          h('code', {}, deck.version || '—'),
          h('span', {}, 'Electron'),
          h('code', {}, deck.versions?.electron || '—'),
          h('span', {}, 'Chromium'),
          h('code', {}, deck.versions?.chrome || '—'),
          h('span', {}, 'Node'),
          h('code', {}, deck.versions?.node || '—'),
        ),
        h('div', { class: 's-note' }, 'Preferences live in this app’s local storage, per machine. The theme itself comes from ', h('code', {}, 'main/app-theme.js'), '.'),
      ),
    ],
  };

  // ---------- rendering ----------
  function nav() {
    return h(
      'nav',
      { class: 'settings-nav' },
      h('button', { class: 'settings-back', onclick: close }, icon('arrow-left'), 'Back to app'),
      SECTIONS.map((s) =>
        s.id
          ? h('button', { class: `settings-nav-item${s.id === section ? ' on' : ''}`, onclick: () => { section = s.id; render(); } }, icon(s.icon), s.name)
          : h('div', { class: 'settings-nav-gap' }),
      ),
      h('div', { class: 'settings-nav-foot' }, `Pino ${deck.version || ''}`.trim()),
    );
  }

  function render() {
    if (!root) return;
    const meta = {
      general: ['General', 'How worktrees and the window behave.'],
      appearance: ['Appearance', 'Customize the theme and how the interface reads.'],
      terminal: ['Terminal', 'Text and cursor for every terminal in Pino.'],
      notifications: ['Notifications', 'What Pino tells you about, and when.'],
      shortcuts: ['Shortcuts', 'Everything Pino can do from the keyboard.'],
      about: ['About', 'Version and build information.'],
    }[section] || ['Settings', ''];
    const body = h(
      'div',
      { class: 'settings-body' },
      h(
        'div',
        { class: 'settings-inner' },
        h('header', { class: 'settings-head' }, h('div', {}, h('h1', { class: 'settings-title' }, meta[0]), h('p', { class: 'settings-sub' }, meta[1]))),
        ...(BODY[section] ? BODY[section]() : []),
      ),
    );
    root.replaceChildren(nav(), body);
  }

  // The sidebar pref is read by sidebar.js and the tab pref by tabs.js.
  function resetSidebarWidth() {
    document.documentElement.style.setProperty('--sidebar-w', '264px');
    store.set('deck.sidebarW', '264');
  }

  function open(id) {
    if (!root) root = $('#settings');
    if (id) section = id;
    document.body.classList.add('settings-open');
    render();
    root.classList.remove('hidden');
  }
  function close() {
    if (!root) return;
    root.classList.add('hidden');
    document.body.classList.remove('settings-open');
    focusActive();
  }
  function togglePanel() {
    if (root && !root.classList.contains('hidden')) close();
    else open();
  }
  const isOpen = () => !!root && !root.classList.contains('hidden');

  return { open, close, toggle: togglePanel, isOpen, apply, get, prefs: () => prefs, resetSidebarWidth };
})();
