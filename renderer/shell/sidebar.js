/* global deck */
'use strict';

// ---------- subagent indicators ----------

// ---------- sidebar ----------
let dragId = null;

// Relative time for a session row ("now", "4m", "3h", "2d").
const fmtAgo = (ts) => {
  if (!ts) return '';
  const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
};
const lastActiveOf = (ws) => Math.max(ws.lastActive || 0, S.runtime[ws.id]?.at || 0);

// One dot per session, and it carries the whole status: green while the agent works,
// amber when it needs you, mint when a finished turn is unread, quiet grey when all is seen.
function dotState(st, r) {
  if (st === 'running' || st === 'starting') return 'running';
  if (st === 'waiting') return 'waiting';
  if (r.unread) return 'unread';
  if (st === 'done') return 'done';
  if (st === 'exited') return 'exited';
  return 'idle';
}

// ---------- pinned sessions (kept at the top of their repository) ----------
const pinned = new Set(store.json('deck.pinned', []));
const savePinned = () => store.setJson('deck.pinned', [...pinned]);
function togglePin(id) {
  pinned.has(id) ? pinned.delete(id) : pinned.add(id);
  savePinned();
  renderSidebar();
}

// ---------- session filter ----------
let filterText = '';
(() => {
  const btn = $('#btn-filter-sessions');
  const row = $('#sidebar-filter');
  const input = $('#sidebar-filter-input');
  btn.addEventListener('click', () => {
    const showing = !row.classList.contains('hidden');
    row.classList.toggle('hidden', showing);
    btn.classList.toggle('on', !showing);
    if (showing) {
      filterText = '';
      input.value = '';
      renderSidebar();
    } else input.focus();
  });
  input.addEventListener('input', () => {
    filterText = input.value.trim().toLowerCase();
    renderSidebar();
  });
  input.addEventListener('keydown', (e) => {
    e.stopPropagation(); // typing must not trigger app shortcuts
    if (e.key === 'Escape') btn.click();
  });
})();

// Keep the relative times fresh while the window is visible.
setInterval(() => {
  if (!document.hidden) renderSidebar();
}, 60 * 1000);

// Show the ⌘1–9 hints only while ⌘ is held, instead of on every row all the time.
// The same goes for the window tabs' ⌃1–9 while ⌃ is held.
for (const [key, cls] of [['Meta', 'cmd-held'], ['Control', 'ctrl-held']]) {
  window.addEventListener('keydown', (e) => e.key === key && document.body.classList.add(cls), true);
  window.addEventListener('keyup', (e) => e.key === key && document.body.classList.remove(cls), true);
}
window.addEventListener('blur', () => document.body.classList.remove('cmd-held', 'ctrl-held'));

// ---------- sidebar visibility (⌘B), remembered per machine ----------
function setSidebarHidden(hidden) {
  document.body.classList.toggle('sidebar-hidden', hidden);
  store.set('deck.sidebarHidden', hidden ? '1' : '');
}
function toggleSidebar() {
  setSidebarHidden(!document.body.classList.contains('sidebar-hidden'));
}
if (store.get('deck.sidebarHidden')) document.body.classList.add('sidebar-hidden');

// ---------- sidebar width (drag the right edge; double-click resets) ----------
(() => {
  const DEFAULT = 270;
  const MIN = 180;
  const MAX = 480;
  const sash = $('#sidebar-sash');
  const setW = (w) => document.documentElement.style.setProperty('--sidebar-w', `${w}px`);
  const clamp = (w) => Math.round(Math.min(MAX, Math.max(MIN, w)));
  const saved = Number(store.get('deck.sidebarW'));
  if (saved) setW(clamp(saved));
  const persist = (w) => store.set('deck.sidebarW', String(w));
  sash.addEventListener('mousedown', (e) => {
    e.preventDefault();
    const sidebar = $('#sidebar');
    const startX = e.clientX;
    const startW = sidebar.getBoundingClientRect().width;
    let w = startW;
    document.body.classList.add('resizing-sidebar');
    trackDrag(
      (ev) => setW((w = clamp(startW + ev.clientX - startX))),
      () => {
        document.body.classList.remove('resizing-sidebar');
        persist(w);
      },
    );
  });
  sash.addEventListener('dblclick', () => {
    setW(DEFAULT);
    persist(DEFAULT);
  });
})();

// ---------- sidebar: repo (workspace) → worktrees ----------
const collapsedRepos = new Set(store.json('deck.collapsedRepos', []));
const saveCollapsed = () => store.setJson('deck.collapsedRepos', [...collapsedRepos]);

// The repo is the group header, so the row shows what distinguishes the worktree.
// Auto-generated names ("max 3") just repeat the repo; show the branch instead.
function itemLabel(ws, branch) {
  // Auto-named: Claude Code's current conversation topic, once it has one.
  if (!ws.nameLocked && ws.topic) return ws.topic;
  const auto = new RegExp(`^${escapeRe(repoName(ws.repo))} \\d+$`);
  if (!auto.test(ws.name)) return ws.name;
  if (!ws.worktree) return 'main checkout';
  // Still on the generated deck/<slug> branch → "worktree N"; switched to a real branch → show it.
  return !branch || branch === shortBranch(ws.branch) ? `worktree ${ws.name.split(' ').pop()}` : branch;
}

// The name shown for a workspace everywhere (sidebar, toolbar, command menu).
const wsLabel = (ws) => itemLabel(ws, shortBranch(S.git[ws.id]?.branch || ws.branch));

// ---------- auto-naming from Claude Code's terminal title ----------
// Claude Code keeps the terminal title set to a short summary of the conversation, prefixed with
// its status glyph (✳ idle, a spinner while working). Strip that, skip non-topics, and only save
// once the text has settled, so a workspace isn't renamed on every flicker.
function cleanTitle(raw) {
  let t = String(raw || '').replace(/[\u0000-\u001f\u007f]/g, '').trim();
  t = t.replace(/^[^\p{L}\p{N}]+/u, '').trim(); // status glyphs, spinners, emoji
  if (t.length < 3 || /^(claude( code)?|opencode)$/i.test(t)) return '';
  if (/^[~/]/.test(t) || /^[\w.-]+@[\w.-]+:/.test(t)) return ''; // a shell's "user@host: ~/dir" title
  return t.length > 60 ? `${t.slice(0, 59).trimEnd()}…` : t;
}
const topicTimers = new Map();
function onClaudeTitle(wsId, raw) {
  const topic = cleanTitle(raw);
  if (!topic) return;
  clearTimeout(topicTimers.get(wsId));
  topicTimers.set(
    wsId,
    setTimeout(() => {
      topicTimers.delete(wsId);
      const ws = wsById(wsId);
      if (ws && ws.topic !== topic) deck.setWorkspaceTopic(wsId, topic);
    }, 1500),
  );
}
function setAutoName(id, auto) {
  const ws = wsById(id);
  if (!ws) return;
  // Turning it off keeps what's shown now as the fixed name.
  deck.setAutoName(id, auto, auto ? null : wsLabel(ws));
}

// Group by repo (first-seen order), pinned sessions first within a repo, and keep
// S.workspaces in that same order so ⌘1–9, ⌘⇧[ ] and ⌘J follow what's on screen.
function groupWorkspaces() {
  const groups = new Map();
  for (const ws of S.workspaces) {
    if (!groups.has(ws.repo)) groups.set(ws.repo, []);
    groups.get(ws.repo).push(ws);
  }
  for (const [repo, items] of groups) {
    groups.set(repo, [...items].sort((a, b) => (pinned.has(b.id) ? 1 : 0) - (pinned.has(a.id) ? 1 : 0)));
  }
  const ordered = [...groups.values()].flat();
  if (ordered.some((w, i) => w !== S.workspaces[i])) {
    S.workspaces = ordered;
    deck.reorderWorkspaces(ordered.map((w) => w.id));
  }
  return groups;
}

function repoHeader(repo, items) {
  const collapsed = collapsedRepos.has(repo);
  return h(
    'div',
    {
      class: `repo-head${collapsed ? ' collapsed' : ''}`,
      title: shortPath(repo),
      onclick: () => {
        collapsed ? collapsedRepos.delete(repo) : collapsedRepos.add(repo);
        saveCollapsed();
        renderSidebar();
      },
    },
    icon(collapsed ? 'folder' : 'folder-open'),
    h('span', { class: 'repo-name' }, repoName(repo)),
    h(
      'button',
      {
        class: 'repo-add',
        title: `New worktree in ${repoName(repo)}`,
        onclick: (e) => {
          e.stopPropagation();
          openModal(repo);
        },
      },
      icon('plus'),
    ),
  );
}

// Status hooks and git polls can arrive in bursts; rebuild the sidebar at most once a frame.
let sidebarQueued = false;
function scheduleSidebar() {
  if (sidebarQueued) return;
  sidebarQueued = true;
  requestAnimationFrame(() => {
    if (sidebarQueued) renderSidebar();
  });
}

function renderSidebar() {
  sidebarQueued = false;
  const list = $('#ws-list');
  const q = filterText;
  const groups = new Map();
  for (const [repo, items] of groupWorkspaces()) {
    const hits = q ? items.filter((ws) => `${wsLabel(ws)} ${repoName(ws.repo)}`.toLowerCase().includes(q)) : items;
    if (hits.length) groups.set(repo, hits);
  }
  let i = 0;
  const rows = [...groups].map(([repo, items]) => {
    const start = i;
    i += items.length;
    const collapsed = collapsedRepos.has(repo);
    return h(
      'li',
      { class: 'repo' },
      repoHeader(repo, items),
      collapsed ? null : h('ul', { class: 'repo-items' }, items.map((ws, j) => wsItem(ws, start + j, list))),
    );
  });
  if (!rows.length) rows.push(h('li', { class: 'sidebar-empty' }, q ? 'No matching sessions' : 'No sessions yet'));
  list.replaceChildren(...rows);
}

function wsItem(ws, i, list) {
  const st = statusOf(ws.id);
  const r = S.runtime[ws.id] || {};
  const label = wsLabel(ws);
  const dot = dotState(st, r);
  const isPinned = pinned.has(ws.id);
  const li = h(
    'li',
    {
      class: `ws-item st-${st}${ws.id === S.activeId ? ' active' : ''}${r.unread ? ' unread' : ''}${isPinned ? ' pinned' : ''}`,
      draggable: 'true',
      title: [
        label,
        `${agentName(ws)} · ${STATUS_TEXT[st]}`,
        st === 'running' && r.activity ? r.activity : '',
        ws.title && ws.title !== label ? `First prompt: ${ws.title}` : '',
        !ws.nameLocked ? 'Named from the agent’s topic · double-click to rename' : '',
        shortPath(ws.cwd),
      ]
        .filter(Boolean)
        .join('\n'),
      'data-shortcut': i < 9 ? `⌘${i + 1}` : null,
      onclick: () => select(ws.id),
      ondblclick: (e) => startRename(ws, e.currentTarget),
      ondragstart: (e) => {
        dragId = ws.id;
        e.currentTarget.classList.add('dragging');
      },
      ondragend: () => {
        dragId = null;
        renderSidebar();
      },
      ondragover: (e) => {
        e.preventDefault();
        list.querySelectorAll('.drop-above').forEach((x) => x.classList.remove('drop-above'));
        e.currentTarget.classList.add('drop-above');
      },
      ondrop: (e) => {
        e.preventDefault();
        if (!dragId || dragId === ws.id || wsById(dragId)?.repo !== ws.repo) return; // reorder within a repo only
        const ids = S.workspaces.map((w) => w.id).filter((x) => x !== dragId);
        ids.splice(ids.indexOf(ws.id), 0, dragId);
        S.workspaces.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
        deck.reorderWorkspaces(ids);
        renderSidebar();
      },
    },
    h('span', { class: `ws-dot s-${dot}`, 'aria-hidden': 'true' }),
    h('span', { class: 'ws-name' }, label),
    h(
      'span',
      { class: 'ws-right' },
      i < 9 ? h('span', { class: 'ws-idx' }, `⌘${i + 1}`) : null,
      h('span', { class: 'ws-time' }, fmtAgo(lastActiveOf(ws))),
      h(
        'button',
        {
          class: `ws-pin${isPinned ? ' on' : ''}`,
          title: isPinned ? 'Unpin session' : 'Pin to the top',
          onclick: (e) => {
            e.stopPropagation();
            togglePin(ws.id);
          },
        },
        icon('push-pin'),
      ),
      h(
        'button',
        {
          class: 'ws-close',
          title: 'Close worktree',
          onclick: (e) => {
            e.stopPropagation();
            closeWorkspace(ws.id);
          },
        },
        icon('x'),
      ),
    ),
  );
  return li;
}

function startRename(ws, li) {
  const nameEl = $('.ws-name', li);
  const shown = wsLabel(ws);
  const input = h('input', { value: shown });
  nameEl.replaceChildren(input);
  input.focus();
  input.select();
  let done = false;
  const finish = async (commit) => {
    if (done) return;
    done = true;
    // Only a real change counts: clicking away from an untouched name mustn't freeze it.
    if (commit && input.value.trim() && input.value.trim() !== shown) {
      ws.name = input.value.trim();
      ws.nameLocked = true;
      await deck.renameWorkspace(ws.id, ws.name);
      const v = views.get(ws.id);
      if (v) v.titleText.textContent = wsLabel(ws);
    }
    renderSidebar();
  };
  input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') finish(true);
    if (e.key === 'Escape') finish(false);
  });
  input.addEventListener('blur', () => finish(true));
  input.addEventListener('click', (e) => e.stopPropagation());
}

function select(id) {
  const ws = wsById(id);
  if (!ws) return;
  S.activeId = id;
  ws.lastActive = Date.now();
  if (S.runtime[id]) S.runtime[id].unread = false;
  deck.setActive(id);
  renderSidebar();
  showView(id);
  refreshGit(id);
}

async function closeWorkspace(id) {
  const idx = S.workspaces.findIndex((w) => w.id === id);
  const removed = await deck.removeWorkspace(id);
  if (!removed) return;
  const v = views.get(id);
  if (v) {
    // The main process has already ended every terminal of this workspace.
    for (const entry of [v.claude, ...v.tabs.map((t) => t.term).filter(Boolean)]) {
      releaseWebgl(entry);
      entry.term.dispose();
    }
    v.el.remove();
    views.delete(id);
  }
  for (const key of [...terms.keys()]) if (key.startsWith(`${id}:`)) terms.delete(key);
  store.remove(tabsKey(id));
  if (pinned.delete(id)) savePinned();
  S.workspaces.splice(idx, 1);
  delete S.runtime[id];
  const next = S.workspaces[Math.min(idx, S.workspaces.length - 1)];
  S.activeId = next?.id || null;
  if (next) select(next.id);
  else {
    renderSidebar();
    showView(null);
  }
}

// Rename from the command menu: make sure the row is on screen first.
function renameActive(id) {
  if (document.body.classList.contains('sidebar-hidden')) setSidebarHidden(false);
  const ws = wsById(id);
  const repo = collapsedRepos.has(ws.repo);
  if (repo) {
    collapsedRepos.delete(ws.repo);
    saveCollapsed();
    renderSidebar();
  }
  const li = $('#ws-list .ws-item.active');
  if (li) startRename(ws, li);
}
