export type Tokens = { input: number; output: number; cacheRead: number; cacheWrite: number }

export type Registro = {
  ts: string
  sessionId: string
  sessionTitle?: string
  prompt: string
  source?: string
  mode?: string
  model?: string
  effort?: string
  steps: number
  tokens: Tokens
  subagentTokens?: Tokens
  subagents: number
  end?: string
  projeto?: string
}

export type Dados = { projeto: string; projetoDir?: string; geradoEm: string; registros: Registro[] }

export async function carregar(): Promise<Dados> {
  const texto = document.getElementById('dados')?.textContent ?? ''
  try {
    return JSON.parse(texto) as Dados
  } catch {
    if (import.meta.env.DEV) return (await import('./sample')).amostra()
    return { projeto: '—', geradoEm: new Date().toISOString(), registros: [] }
  }
}

const ZERO: Tokens = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }
export const tok = (r: Registro): Tokens => {
  const b = r.subagentTokens ?? ZERO
  return {
    input: r.tokens.input + b.input,
    output: r.tokens.output + b.output,
    cacheRead: r.tokens.cacheRead + b.cacheRead,
    cacheWrite: r.tokens.cacheWrite + b.cacheWrite,
  }
}
export const tot = (t: Tokens) => t.input + t.output + t.cacheRead + t.cacheWrite
export const totalRegistro = (r: Registro) => tot(tok(r))
export const somar = (rs: Registro[]) =>
  rs.reduce<Tokens>((a, r) => {
    const t = tok(r)
    return { input: a.input + t.input, output: a.output + t.output, cacheRead: a.cacheRead + t.cacheRead, cacheWrite: a.cacheWrite + t.cacheWrite }
  }, ZERO)

const nf = new Intl.NumberFormat('pt-BR')
export const fmt = (n: number) => nf.format(Math.round(n))
export const comp = (n: number) =>
  n >= 1e6
    ? (n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'M'
    : n >= 1e3
      ? (n / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'k'
      : String(Math.round(n))
export const pct = (a: number, b: number) =>
  b ? (a / b * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%' : '0%'

export const dataL = (iso: string) => new Date(iso).toLocaleDateString('pt-BR')
export const dataCurta = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')
export const horaL = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
export const diaKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const modelo = (id?: string) => {
  if (!id) return '—'
  const m = /claude-([a-z]+)-(\d+)(?:-(\d+))?/.exec(id)
  return m ? `${m[1]![0]!.toUpperCase()}${m[1]!.slice(1)} ${m[2]}${m[3] ? '.' + m[3] : ''}` : id
}

export const MODOS: Record<string, { nome: string; cor: string }> = {
  default: { nome: 'Manual', cor: 'var(--mode-manual)' },
  acceptEdits: { nome: 'Accept edits', cor: 'var(--mode-accept)' },
  plan: { nome: 'Plan', cor: 'var(--mode-plan)' },
  auto: { nome: 'Auto', cor: 'var(--mode-auto)' },
  bypassPermissions: { nome: 'Bypass', cor: 'var(--mode-bypass)' },
  dontAsk: { nome: "Don't ask", cor: 'var(--mode-manual)' },
}
export const modo = (m?: string) => (m ? (MODOS[m]?.nome ?? m) : '—')
export const corModo = (m?: string) => (m ? (MODOS[m]?.cor ?? 'var(--mode-manual)') : 'var(--mode-manual)')

export const palavras = (t: string) => (t.trim().match(/\S+/g) ?? []).length
export const ehComando = (r: Registro) =>
  /^\s*\//.test(r.prompt) ||
  /^\s*<(task-notification|agent-message|system-reminder|local-command)/.test(r.prompt) ||
  (!!r.source && r.source !== 'user' && r.source !== 'sdk')

export const nomeSessao = (id: string, rs: Registro[]) =>
  rs.find(r => r.sessionTitle)?.sessionTitle ?? `Sessão ${id.slice(0, 8)}`

export const duracao = (de: string, ate: string) => {
  const min = Math.round((Date.parse(ate) - Date.parse(de)) / 60000)
  if (min < 1) return '< 1 min'
  if (min < 60) return `${min} min`
  return `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`
}
