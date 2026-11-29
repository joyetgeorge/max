# AGENTS.md

Pino: macOS-only Electron app (arm64) that runs several `claude` agents side by side. A **workspace** = one `claude` process in a real PTY (`node-pty`), usually in its own git worktree, with browser-style tabs. No bundler, no modules, no test suite, no linter. `CLAUDE.md` holds the longer architecture write-up — update it too when structure changes.

## Commands

```bash
npm install          # runs postinstall: electron-rebuild -f -w node-pty (needed after Electron bumps)
npm start            # run from source (electron .)
node --check <file>  # the only "lint": syntax-check every JS file you edit
npm run dist         # → dist/Pino-<version>-arm64.dmg + .zip
npm run dist:dir     # → dist/mac-arm64/Pino.app only (faster)
```

**Smoke test — the only automated check.** `main/index.js` has an env-driven mode; always use a throwaway data dir so real workspaces are never touched:

```bash
DECK_USER_DATA=/tmp/pino-test DECK_SMOKE_SHOT=/tmp/pino-test/shot.png DECK_SMOKE_DELAY=8000 \
DECK_SMOKE_EVAL="console.log('[SMOKE]', S.workspaces.length)" ELECTRON_ENABLE_LOGGING=1 \
npx electron . 2>&1 | grep SMOKE
```

- `DECK_USER_DATA` sets `app.setPath('userData')`; the single-instance lock is per data dir, so it runs alongside the real app.
- `DECK_SMOKE_EVAL` runs in the renderer at t=3 s (`S`, `views`, `terms`, `openTab`/`activateTab` are reachable). At `DECK_SMOKE_DELAY` ms (default 12000) it writes the PNG **and** `<shot>.json` (main-process runtime map), then quits. `DECK_SMOKE_W`/`DECK_SMOKE_H` set the window size.
- Seed `$DECK_USER_DATA/state.json` with a workspace; set `"claudeCommand": "true ||"` so a real `claude` isn't launched. Read the PNG to verify UI changes.
- A dirty Files-tab editor blocks quit with a modal "unsaved files" dialog (see `before-quit`), which can hang the smoke run.

## Layout

- `main/` — CommonJS, entry `main/index.js`. Owns state, PTYs (keyed `` `${wsId}:${kind}` ``, kinds `claude`, `shell`, `shell-2`…), git/worktrees, notifications, and the token-protected `127.0.0.1` hook server. One module per concern (`state`, `hooks`, `git`, `files`, `search`, `code-nav`, `rn-net`, `icons`, `app-theme`, `util`).
- `main/state.js` — `createStore()` is the **only** writer of `state.json` (atomic write, rolling backups in `state-backups/`, newest good backup on parse failure). Don't write that file from anywhere else. It also holds `settings.agent` (`claude` or `opencode`), the CLI a worktree's agent tab starts.
- `main/preload.js` — exposes one object, `window.deck`; IPC channels are named `area:action` (`ws:create`, `fs:search`, `code:definition`…). Any cross-process feature touches three files: handler in `main/index.js`, bridge in `main/preload.js`, caller in `renderer/`.
- `renderer/` — plain browser scripts loaded by `index.html` in order; no imports, no modules. `lib/*` and `views/*` are IIFEs publishing one global (`Kit`, `AppTheme`, `Review`, `QuickOpen`, `SearchPanel`, `Explorer`); `apps/*` each call `DeckApps.register()`; `apps/index.js` is the registry — one shared instance per app whose element is moved into whichever tab shows it.
- `renderer/shell/*` — these share one global scope, so **load order matters** (`state → terminals → tabs → sidebar → new-worktree → tooltip → palette → settings → app`). Adding a file here means adding it to `index.html` in the right place. `settings.js` is the ⌘, page (`AppSettings`): it applies the accent, interface scale and terminal prefs from `deck.settings` (localStorage) on top of the theme.
- Packaging ships only `main/**` and `renderer/**` (`build.files` in `package.json`); a new top-level folder must be added there.

## Gotchas

- **⌘R reloads the renderer only.** Anything in `main/` needs a full app restart.
- The installed Pino and `npm start` share `~/Library/Application Support/pino/state.json`; a second copy hands over via `requestSingleInstanceLock`. Never let two copies write state.
- **Strict CSP** in `index.html` (`script-src 'self'`, no `unsafe-eval`): no runtime code generation. Monaco is loaded lazily through its AMD loader from `node_modules/monaco-editor/min/vs`. Paths in `index.html` are relative to `index.html`; those in stylesheets to the stylesheet.
- Worktrees live at `~/.pino/worktrees/<repo>/<slug>` on `deck/<slug>` branches; the slug is suffixed with the workspace id's first 4 chars, which is how orphaned worktrees are re-adopted on startup.
- Theme single source of truth is `main/app-theme.js` (fonts, two colour schemes, ANSI palette, opacity, blur) → `renderer/lib/theme.js` → CSS variables. Never hard-code colours; runtime overrides from Settings (⌘,) live in `deck.settings` and win over the theme.
- Git diff scopes: `uncommitted` diffs against `HEAD`; any other scope diffs against the merge-base with the workspace's base branch.
- Agent status comes from Claude Code hooks (`EVENTS` in `main/hooks.js`): per-workspace settings files in `<userData>/hooks/<wsId>.json` are passed to `claude` via `--settings`; they POST to the app's HTTP server. A repo can override the command (`claudeCommand`), with Pino's own args appended.
- Renderer persistence is `localStorage` via `Kit.store`: `deck.tabs.<wsId>` for tab layouts, `deck.app.*` for app data, `deck.<pref>` for shell prefs.
- Packaged builds are ad-hoc signed (`identity: "-"`), not notarized, arm64 only.
- `README.md` is the user-facing feature/shortcut reference; keep it current when adding shortcuts or apps.
