# Max

**Run several coding agents at once — each in its own checkout, a tab away.**

Max is a macOS app for working with AI coding agents in parallel. Every task gets its own workspace: one agent, one branch, one set of tabs. Switch between them like browser tabs and see their progress from the sidebar.

![The Max window, with repositories and sessions on the left and a file open on the right](docs/screenshots/app.png)

## Why Max

- **One workspace per task.** Each workspace runs its own agent in a fresh git worktree, so two agents never edit the same files. When a task is done, the work is already isolated on its own branch.
- **See what is happening at a glance.** One dot per session tells you whether the agent is working, waiting for you, or finished while you were away. No logs to read.
- **Everything is a tab.** The agent, extra shells, a VS Code–style review of the changes, a file browser with an editor and Markdown preview, plus small tools like JSON, Network, Tasks and Notes.
- **Your agent, your choice.** Claude Code or OpenCode, picked once in Settings.
- **Keyboard first.** Every action has a shortcut, and `⌘K` lists them all.
- **Private by default.** No account, no telemetry, no server of ours. Max talks to your agent and to git, nothing else.

## Install

1. Download `Max-0.1.0-arm64.dmg` from [Releases](https://github.com/joyetgeorge/max/releases/latest).
2. Open the disk image and drag **Max** into your Applications folder.
3. The first time, right-click Max → **Open**. Max is signed locally, not notarized, so macOS asks once.

**Requirements:** an Apple-silicon Mac, `git`, and [Claude Code](https://claude.com/claude-code) or [OpenCode](https://opencode.ai) installed and signed in.

## Getting started

1. Press **⌘N** (or the folder-plus button next to **Repositories**).
2. Pick a repository, describe the task, and press **Create worktree**. Max creates the branch and worktree for you and starts the agent.
3. Work elsewhere while it runs. A green, pulsing dot means it is busy; an amber dot means it needs your input.
4. When it is done, open the workspace and use the **Review** tab to read the changes, or open a shell to commit and push.

## Repositories and sessions

<img src="docs/screenshots/sidebar.png" width="260" align="right" alt="The sidebar with three repositories and their sessions">

The sidebar is grouped by repository. Under each repository is one line per session: what the agent is working on, how long ago it last did something, and a single status dot.

| Dot | What it means |
|---|---|
| Green, pulsing | The agent is working |
| Amber | The agent needs you — a permission or a question |
| Mint | Finished, and you have not looked yet |
| Grey | Idle; you have seen everything |
| Red | The agent stopped |

Hover a session for **pin** (keeps it at the top of its repository) and **close**. The funnel at the top filters sessions by name.

<br clear="right">

## Tabs

Every tool in a workspace is a tab, and tabs behave like browser tabs: open with **⌘T**, close with **⌘W**, reorder by dragging, and reopen the last one with **⌘⇧T**. The agent keeps running when you close its tab.

<img src="docs/screenshots/tabs.png" alt="Tabs for the agent, Files, JSON Editor, Tasks and a new tab">

## Starting a workspace

The task you type becomes the agent's first prompt, so it can get going without you explaining everything again.

![The new worktree dialog](docs/screenshots/new-worktree.png)

## Settings

Press **⌘,** for settings. Choose which agent to run, change the colour scheme and accent, resize the interface, or tune the terminal. Everything applies immediately.

![Settings, General](docs/screenshots/settings-general.png)

![Settings, Appearance](docs/screenshots/settings-appearance.png)

## Command menu

**⌘K** opens everything Max can do — open a tool, jump to a session, review changes, restart an agent.

![The command menu](docs/screenshots/command-menu.png)

## Shortcuts

| Keys | Action |
|---|---|
| ⌘N | New workspace |
| ⌘K | Command menu |
| ⌘, | Settings |
| ⌘1–9 | Switch workspace |
| ⌘⇧[ / ⌘⇧] | Previous / next workspace |
| ⌘J | Jump to the workspace that needs you |
| ⌘B | Show or hide the sidebar |
| ⌘T | New tab |
| ⌘W | Close tab |
| ⌘⇧T | Reopen closed tab |
| ⌃Tab / ⌃⇧Tab | Next / previous tab |
| ⌘P | Go to file |
| ⌘⇧F | Search in files |
| ⌘⇧E | Files tab |
| ⌘⇧D | Review changes |
| ⌘\` | Shell tab |
| ⌘⇧R | Restart the agent |
| ⇧↵ | New line in the agent's prompt |

Double-click a session to rename it. Drag sessions to reorder them inside a repository.

## Good to know

- **Closing a tab does not stop the agent.** It keeps working in the background; only quitting Max stops it.
- Worktrees are created under `~/.max/worktrees`, one per workspace, on a `deck/…` branch.
- Your sessions, tabs and settings live in `~/Library/Application Support/max`. Delete that folder to start over.
- Run one copy of Max at a time — the installed app and a copy run from source share the same data.
- The app is built for macOS on Apple silicon and is not notarized.

## Run from source

```bash
npm install   # also rebuilds the terminal engine for Electron
npm start     # run Max from source
npm run dist  # build dist/Max-<version>-arm64.dmg
```
