export interface ThreadRow {
  workspaceId: string
  workspaceName: string
  project: string
  branch: string
  unread: boolean
  terminalId: string | null
  title: string
  sessionTitle: string | null
  messageCount: number | null
  agent: string
  state: 'working' | 'blocked' | 'waiting' | 'done'
  stateStartedAt: number
}

export interface ThreadsPayload {
  threads: ThreadRow[]
}

export type OpenThreadOutcome = 'focused' | 'workspace_opened' | 'already_in_workspace'

declare module 'orca' {
  interface PluginRequests {
    'threads.list': { output: ThreadsPayload }
    'threads.open': {
      input: { workspaceId: string; terminalId?: string | null }
      output: { ok: boolean; outcome: OpenThreadOutcome }
    }
  }
  interface PluginPanelEvents {
    'threads.updated': ThreadsPayload
  }
}
