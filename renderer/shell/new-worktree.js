/* global deck */
'use strict';

// ---------- new workspace modal ----------
const modal = $('#modal');
const f = {
  repo: $('#f-repo'),
  base: $('#f-base'),
  name: $('#f-name'),
  worktree: $('#f-worktree'),
  prompt: $('#f-prompt'),
  setup: $('#f-setup'),
  claudeCmd: $('#f-claude-cmd'),
  setupWrap: $('#f-setup-wrap'),
  sub: $('.switch-row-sub'),
  error: $('#f-error'),
  submit: $('#f-submit'),
};
const WORKTREE_SUB = 'A new <code>deck/…</code> branch in <code>~/.pino/worktrees</code>, so agents never share a checkout.';
const SHARED_SUB = 'Runs in the repository’s own checkout, on that branch. Only one agent at a time.';

function recentRepos() {
  const fromWs = S.workspaces.map((w) => w.repo);
  const known = Object.entries(S.repos)
    .sort((a, b) => (b[1].lastUsed || 0) - (a[1].lastUsed || 0))
    .map(([r]) => r);
  return [...new Set([...known, ...fromWs])];
}

// ---------- welcome screen (no worktrees yet) ----------
// Recent repositories, plus git folders found in the usual places, one click from the new-worktree
// sheet. Suggestions are asked for once per session and filtered against what you already opened.
let welcomeSuggestions = [];
let welcomeSuggestionsAsked = false;

function welcomeRow(root) {
  const parent = root.replace(/\/[^/]+$/, '');
  return h(
    'li',
    {},
    h(
      'button',
      { class: 'welcome-repo', title: shortPath(root), onclick: () => openModal(root) },
      icon('folder-simple'),
      h('span', { class: 'w-name' }, repoName(root)),
      h('span', { class: 'w-path' }, shortPath(parent)),
    ),
  );
}

function renderWelcome() {
  const list = $('#welcome-repos');
  if (!list) return;
  if (!welcomeSuggestionsAsked) {
    welcomeSuggestionsAsked = true;
    deck
      .suggestRepos?.()
      .then((rows) => {
        welcomeSuggestions = Array.isArray(rows) ? rows : [];
        renderWelcome();
      })
      .catch(() => {});
  }
  const rows = recentRepos().slice(0, 4);
  const seen = new Set(rows);
  for (const root of welcomeSuggestions) {
    if (rows.length >= 6) break;
    if (seen.has(root)) continue;
    seen.add(root);
    rows.push(root);
  }
  list.replaceChildren(...rows.map(welcomeRow));
}

async function loadRepo(dir) {
  f.error.textContent = '';
  f.base.replaceChildren();
  try {
    const info = await deck.inspectRepo(dir);
    if (![...f.repo.options].some((o) => o.value === info.root)) f.repo.prepend(h('option', { value: info.root }, shortPath(info.root)));
    f.repo.value = info.root;
    f.base.replaceChildren(...info.branches.map((b) => h('option', { value: b, selected: b === info.current }, b)));
    f.setup.value = info.setup;
    f.claudeCmd.value = info.claudeCommand;
    f.submit.disabled = false;
  } catch (e) {
    f.error.textContent = `Not a git repository: ${ipcError(e)}`;
    f.submit.disabled = true;
  }
}

async function openModal(preferRepo) {
  const repos = recentRepos();
  // First run: choose a folder before the sheet opens, so cancelling the picker cancels cleanly.
  const dir = (typeof preferRepo === 'string' && preferRepo) || wsById(S.activeId)?.repo || repos[0] || (await deck.pickRepo());
  if (!dir) return;
  f.repo.replaceChildren(...repos.map((r) => h('option', { value: r }, shortPath(r))));
  f.name.value = '';
  f.prompt.value = '';
  f.error.textContent = '';
  f.submit.disabled = true;
  $('#f-base-label').textContent = f.worktree.checked ? 'Base branch' : 'Branch (checked out in the repo)';
  f.sub.innerHTML = f.worktree.checked ? WORKTREE_SUB : SHARED_SUB;
  f.submit.textContent = f.worktree.checked ? 'Create worktree' : 'Create session';
  f.setupWrap.classList.toggle('hidden', !f.worktree.checked);
  modal.classList.remove('hidden');
  await loadRepo(dir);
  f.prompt.focus();
}
const closeModal = () => {
  modal.classList.add('hidden');
  focusActive();
};

$('#f-close').addEventListener('click', closeModal);

$('#f-browse').addEventListener('click', async () => {
  const dir = await deck.pickRepo();
  if (dir) loadRepo(dir);
});
f.repo.addEventListener('change', () => loadRepo(f.repo.value));
f.worktree.addEventListener('change', () => {
  f.setupWrap.classList.toggle('hidden', !f.worktree.checked);
  // Without a worktree the repo root itself is switched to this branch.
  $('#f-base-label').textContent = f.worktree.checked ? 'Base branch' : 'Branch (checked out in the repo)';
  f.sub.innerHTML = f.worktree.checked ? WORKTREE_SUB : SHARED_SUB;
  f.submit.textContent = f.worktree.checked ? 'Create worktree' : 'Create session';
});
$('#f-cancel').addEventListener('click', closeModal);
modal.addEventListener('mousedown', (e) => e.target === modal && closeModal());
modal.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModal();
  if (e.key === 'Enter' && e.metaKey) {
    e.preventDefault();
    $('#new-form').requestSubmit();
  }
});
$('#new-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (f.submit.disabled) return;
  f.submit.disabled = true;
  f.error.textContent = '';
  try {
    const ws = await deck.createWorkspace({
      repo: f.repo.value,
      name: f.name.value.trim(),
      useWorktree: f.worktree.checked,
      baseBranch: f.base.value,
      prompt: f.prompt.value.trim(),
      setup: f.setup.value.trim(),
      claudeCommand: f.claudeCmd.value.trim(),
    });
    S.workspaces.push(ws);
    S.repos[ws.repo] = { ...(S.repos[ws.repo] || {}), setup: f.setup.value.trim(), claudeCommand: f.claudeCmd.value.trim() || undefined, lastUsed: Date.now() };
    modal.classList.add('hidden');
    select(ws.id);
    // The setup command runs in a background Shell tab; Claude keeps the focus.
    if (ws.pendingSetup) openTab(ws.id, 'shell', { activate: false });
  } catch (err) {
    f.error.textContent = ipcError(err);
  } finally {
    f.submit.disabled = false;
  }
});
// Welcome screen: pick a folder first, then fill in the sheet. ⌘N keeps its quicker behaviour
// (the active or most recent repository is preselected).
async function openWelcome() {
  const dir = await deck.pickRepo();
  if (dir) await openModal(dir);
}

$('#btn-new-empty').addEventListener('click', () => openWelcome());
