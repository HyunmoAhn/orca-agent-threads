import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import type { HostMethods } from 'orca/host'
import type { OrcaWorkerApi } from 'orca/worker'
import type { ThreadRow, ThreadsPayload } from './protocol'

const execFileAsync = promisify(execFile)
type AgentSession = HostMethods['agent.listSessions']['result']['sessions'][number]

function threadPriority(t: ThreadRow): number {
  if (t.state === 'blocked' || t.state === 'waiting') return 0
  if (t.state === 'done' && t.unread) return 1
  if (t.state === 'working') return 2
  return 3
}

export default function activate(orca: OrcaWorkerApi): void {
  async function loadThreads(): Promise<ThreadsPayload> {
    const { workspaces } = await orca.host.call('workspace.list', { includeStatus: true })
    const threads: ThreadRow[] = []
    const byId = new Map<string, AgentSession>()
    const byWorkspaceAgent = new Map<string, AgentSession>()

    try {
      const { sessions } = await orca.host.call('agent.listSessions', { limit: 200 })
      for (const session of sessions) {
        byId.set(session.sessionId, session)
        if (session.workspaceId === null) continue

        const key = `${session.workspaceId}:${session.agent}`
        const current = byWorkspaceAgent.get(key)
        const running = session.running === true
        const currentRunning = current?.running === true
        if (!current || (running && !currentRunning) ||
            (running === currentRunning && session.updatedAt > current.updatedAt)) {
          byWorkspaceAgent.set(key, session)
        }
      }
    } catch {
      // Recent session history is optional; agent rows still load without it.
    }

    for (const ws of workspaces) {
      try {
        const { agents } = await orca.host.call('agents.list', { workspaceId: ws.id })
        for (const a of agents) {
          const matched = a.sessionId ? byId.get(a.sessionId) : byWorkspaceAgent.get(`${ws.id}:${a.agent}`)
          const sessionTitle = matched?.title?.trim() || null
          const messageCount = typeof matched?.messageCount === 'number' ? matched.messageCount : null
          threads.push({
            workspaceId: ws.id,
            workspaceName: ws.name,
            project: ws.project ?? '',
            branch: ws.branch ?? '',
            unread: ws.status?.unread ?? false,
            terminalId: a.terminalId,
            title: sessionTitle || a.task?.title || a.title || ws.name,
            sessionTitle,
            messageCount,
            agent: a.agent ?? 'agent',
            state: a.state,
            stateStartedAt: a.stateStartedAt,
          })
        }
      } catch {
        // Ignore workspaces whose agent list is temporarily unavailable.
      }
    }

    threads.sort((a, b) => {
      const diff = threadPriority(a) - threadPriority(b)
      return diff !== 0 ? diff : b.stateStartedAt - a.stateStartedAt
    })

    return { threads }
  }

  async function resolvePluginKey(orcaBin: string): Promise<string> {
    try {
      const { stdout } = await execFileAsync(orcaBin, ['plugin', 'list', '--json'])
      const parsed = JSON.parse(stdout) as {
        result?: { plugins?: { pluginKey?: string }[] }
      }
      const match = parsed.result?.plugins?.find(
        (p) => typeof p.pluginKey === 'string' && p.pluginKey.endsWith('.agent-threads')
      )
      if (match?.pluginKey) return match.pluginKey
    } catch {
      // Fall back to the published plugin key below.
    }
    return 'HyunmoAhn.agent-threads'
  }

  orca.commands.register('threads.open', async () => {
    const orcaBin =
      process.env.ORCA_CLI_COMMAND || '/Applications/Orca.app/Contents/Resources/bin/orca'
    const pluginKey = await resolvePluginKey(orcaBin)
    await execFileAsync(orcaBin, ['plugin', 'open', pluginKey, '--panel', 'threads'])
    return 'Opened Threads panel'
  })

  orca.panels.handle('threads.list', async () => loadThreads())

  orca.panels.handle('threads.open', async ({ workspaceId, terminalId }) => {
    let currentWorkspaceId: string | null = null
    try {
      const ctx = await orca.host.call('workspace.readContext')
      currentWorkspaceId = ctx?.workspaceId ?? null
    } catch {
      // Ignore context read failures; workspace.open fallback still works.
    }

    let focused = false
    if (terminalId) {
      try {
        const res = await orca.host.call('terminal.focus', { terminalId })
        focused = Boolean(res?.focused)
        if (!focused) {
          orca.log(`terminal.focus returned focused=false for ${terminalId}; falling back to workspace.open`)
        }
      } catch (err) {
        orca.log(`terminal.focus failed for ${terminalId}: ${String(err)}; falling back to workspace.open`)
      }
    }

    if (focused) {
      return { ok: true, outcome: 'focused' }
    }

    if (currentWorkspaceId && currentWorkspaceId === workspaceId) {
      return { ok: true, outcome: 'already_in_workspace' }
    }

    await orca.host.call('workspace.open', { workspaceId })
    return { ok: true, outcome: 'workspace_opened' }
  })

  let refreshing = false
  const pushRefresh = async () => {
    if (refreshing) return
    refreshing = true
    try {
      orca.panels.post('threads.updated', await loadThreads())
    } finally {
      refreshing = false
    }
  }

  orca.events.on('agent.status.changed', pushRefresh)
  orca.events.on('workspace.changed', pushRefresh)
}
