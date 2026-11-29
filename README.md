# Pino

Pino is a macOS app for running several coding agents at the same time.

Each task gets its own workspace with its own git worktree, its own agent and its own tabs. You move between workspaces the way you move between browser tabs, and the sidebar shows which agents are busy, which need you and which have finished.

![The Pino window, with repositories and sessions on the left and a file open on the right](docs/screenshots/app.png)

## What it does

- **One workspace per task.** Every workspace runs its agent in a fresh git worktree on a separate branch, so agents never edit the same files.
- **Status at a glance.** A single dot per session shows whether the agent is working, waiting for you, or finished while you were away.
- **Tabs for everything.** The agent, extra shells, a review of the changes, a file browser with an editor and Markdown preview, and a few small tools.
- **Claude Code or OpenCode.** Pick the agent in Settings.
- **Keyboard shortcuts.** Most actions have one, and ⌘K lists the rest.
- **No account, no telemetry.** Pino talks to your agent and to git, nothing else.

## Install

1. Download `Pino-<version>-arm64.dmg` from [Releases](https://github.com/joyetgeorge/max/releases/latest).
2. Open the disk image and drag **Pino** into your Applications folder.
3. The first time you open Pino, right-click it and choose **Open**. The app is signed locally rather than notarized, so macOS asks once.

**Requirements:** an Apple-silicon Mac, `git`, and [Claude Code](https://claude.com/claude-code) or [OpenCode](https://opencode.ai) installed and signed in.

## Getting started

1. Press **⌘N**, click **Choose folder…** on the welcome screen, or pick a repository it already lists (recent ones, plus git repos found in `~/Developer`, `~/Projects`, `~/Code`, `~/src` and `~/Documents/GitHub`).
2. Pick a repository, describe the task, then press **Create worktree**. Pino makes the branch and worktree for you and starts the agent.
3. Work elsewhere while it runs. A green, pulsing dot means it is busy. An amber dot means it needs your input.
4. When it is done, open the workspace and use the **Review** tab to read the changes, or open a shell to commit and push.

## Repositories and sessions

<img src="docs/screenshots/sidebar.png" width="260" align="right" alt="The sidebar with three repositories and their sessions">

The sidebar is grouped by repository. Under each repository is one line per session: what the agent is working on, how long ago it last did something, and a single status dot.

| Dot | What it means |
|---|---|
| Green, pulsing | The agent is working |
| Amber | The agent needs you, for a permission or a question |
| Mint | Finished, and you have not looked yet |
| Grey | Idle, and you have seen everything |
| Red | The agent stopped |

Hover a session to pin it to the top of its repository or to close it. The funnel at the top filters sessions by name.

<br clear="right">

## Tabs

Every tool in a workspace is a tab, and tabs work like browser tabs. ⌘T opens one, ⌘W closes it, drag to reorder, and ⌘⇧T brings back the last one you closed. Closing the agent tab does not stop the agent.

Your favourite apps can also live in the workspace toolbar: turn them on in **Settings → General → Toolbar** and an icon appears next to the branch and change count, one click away.

<img src="docs/screenshots/tabs.png" alt="Tabs for the agent, Files, JSON Editor, Tasks and a new tab">

## Starting a workspace

Press ⌘N or click the folder-plus button. Type the task, and it becomes the agent's first prompt, so you do not have to explain it again once the session starts.

![The new worktree dialog](docs/screenshots/new-worktree.png)

## Settings

Press **⌘,** to open Settings. Choose Claude Code or OpenCode, pick a colour scheme and accent, change the interface scale, or adjust the terminal font and cursor. Changes apply as you make them. **Appearance → App icon** picks one of the bundled icons for the Dock and the empty screen. **General → Toolbar** picks which apps get a shortcut icon in the workspace toolbar. **General → Reset app** deletes every workspace, saved item and preference, then restarts from scratch.

![Settings, General](docs/screenshots/settings-general.png)

![Settings, Appearance](docs/screenshots/settings-appearance.png)

## Command menu

**⌘K** opens a list of everything Pino can do: open a tool, jump to a session, review changes, or restart an agent.

![The command menu](docs/screenshots/command-menu.png)

## Shortcuts

The ones you will use most:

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

Double-click a session to rename it, or drag it to reorder it inside its repository.

## Good to know

- Closing a tab does not stop the agent. It keeps working in the background, and quitting Pino stops it.
- Worktrees are created under `~/.max/worktrees`, one per workspace, on a `deck/...` branch.
- Sessions, tabs and settings live in `~/Library/Application Support/max`. Both folders keep their old names so work from before the rename carries over. Delete the support folder to start over.
- Run one copy of Pino at a time. The installed app and a copy run from source share the same data.
- Pino is built for macOS on Apple silicon and is not notarized.

## Run from source

```bash
npm install   # also rebuilds the terminal engine for Electron
npm start     # run Pino from source
npm run dist  # build dist/Pino-<version>-arm64.dmg
```
