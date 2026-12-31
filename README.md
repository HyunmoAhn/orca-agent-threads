# Agent Threads

![Agent Threads Banner](assets/cover.png)

A lightweight **Orca** sidebar plugin that gathers every live coding-agent session across your workspaces into a single prioritized thread feed—so you can spot what needs attention or finished while you were away, and jump straight into that session with one click.

## Features

- **Action-first default view (`Active`)**: Shows sessions that **need attention** (`blocked` / `waiting`), **unread completed** sessions, and **working** sessions by default.
- **Distinct Unread Done highlight**: Finished sessions you haven't checked yet stand out in vivid orange so completed work never gets buried.
- **Real session titles & message counts**: Uses Orca's session history metadata to display actual conversation titles and message counts instead of generic terminal names.
- **Instant jump to session**: Click any thread to focus its workspace and agent terminal in Orca's main view.
- **Quick access**: Press **`Alt+Shift+T`** (`⌥⇧T`) or open Command Palette (**`Cmd+J`**) and run **`Open Threads`**.
- **Automatic UI language**: Follows Orca's locale automatically (**English**, **Korean**, **Japanese**).
- **Compact sidebar friendly**: Stays clean and readable even at narrow sidebar widths (`<= 260px`).

![Agent Threads Screenshot](assets/screenshot.png)

## Installation

```sh
orca plugin install HyunmoAhn/orca-agent-threads
```

Approve the requested permissions when prompted, then open the panel with **`Alt+Shift+T`** (`⌥⇧T`) or **`Cmd+J` → `Open Threads`**.

## Permissions

| Capability | Why it is needed |
| --- | --- |
| `workspace:read` | List workspaces and read unread/agent status across projects. |
| `workspace:write` | Focus the target terminal or open the workspace when you click a thread. |
| `agent:read` | Receive live `agent.status.changed` updates without polling. |
| `history:read` | Read session titles and message counts (metadata only; never reads conversation text). |

## Development

```sh
orca plugin validate .
orca plugin check .
orca plugin dev watch .
```

## License

[MIT](LICENSE)
