export type Tokens = {
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
}

/** Uma linha de `.agitrace/registro.jsonl`: um prompt e o que ele consumiu. */
export type Registro = {
  /** ISO 8601, quando o prompt foi enviado. */
  ts: string
  sessionId: string
  sessionTitle?: string
  prompt: string
  /** Quem enviou: `user`, `sdk`, `system`, ... (o campo `source` do hook). */
  source?: string
  /** `default`, `acceptEdits`, `plan`, `auto`, `bypassPermissions`, `dontAsk`. */
  mode?: string
  model?: string
  effort?: string
  /** Chamadas ao modelo do loop principal neste turno. */
  steps: number
  /** Tokens do loop principal. */
  tokens: Tokens
  /** Tokens somados de todos os subagentes que rodaram neste turno. */
  subagentTokens: Tokens
  subagents: number
  /** Como o turno terminou: `answer`, `aborted`, `refusal`, `error`. */
  end?: string
  /** Pasta do projeto; só no dashboard, que junta os registros de vários projetos. */
  projeto?: string
}

export type Totais = {
  sessionPrompts: number
  sessionTokens: number
  projectPrompts: number
  projectTokens: number
}

/** O que o prompt mais recente usou: mostrado na faixa. */
export type Atual = { model?: string; effort?: string; mode?: string }

declare module 'claude-code' {
  interface PluginState {
    agitrace: {
      totais: Shaped<Totais>
      atual: Shaped<Atual>
      /** Os prompts desta sessão, os mais recentes por último (até 200). */
      sessao: Shaped<Registro[]>
      /** Se a faixa mostra as colunas de KPIs (Detalhes) ou a linha compacta. */
      detalhes: boolean
    }
  }
}
