import type { Registro, Tokens } from '../types'

export const vazio = (): Tokens => ({ input: 0, output: 0, cacheRead: 0, cacheWrite: 0 })

export const soma = (a: Tokens, b: Tokens): Tokens => ({
  input: a.input + b.input,
  output: a.output + b.output,
  cacheRead: a.cacheRead + b.cacheRead,
  cacheWrite: a.cacheWrite + b.cacheWrite,
})

export const totalDe = (t: Tokens) => t.input + t.output + t.cacheRead + t.cacheWrite

export const tokensDoRegistro = (r: Registro) => soma(r.tokens, r.subagentTokens)

export const ler = (texto: string): Registro[] =>
  texto
    .split('\n')
    .filter(l => l.trim() !== '')
    .flatMap(l => {
      try {
        return [JSON.parse(l) as Registro]
      } catch {
        return []
      }
    })

/** 183628 → "183.628" */
export const num = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')

/** 183628 → "183,6k"; 2400000 → "2,4M" */
export const compacto = (n: number) => {
  const f = (v: number, s: string) => `${(Math.round(v * 10) / 10).toFixed(1).replace('.', ',').replace(',0', '')}${s}`
  if (n >= 1_000_000) return f(n / 1_000_000, 'M')
  if (n >= 1_000) return f(n / 1_000, 'k')
  return String(n)
}

const pct = (parte: number, todo: number) =>
  todo === 0 ? '0%' : `${(Math.round((parte / todo) * 1000) / 10).toFixed(1).replace('.', ',').replace(',0', '')}%`

/** "claude-opus-5-5" → "Opus 5.5"; ids desconhecidos ficam como vieram. */
export const modeloCurto = (id?: string) => {
  if (!id) return '—'
  const m = /claude-([a-z]+)-(\d+)(?:-(\d+))?/.exec(id)
  if (!m) return id
  const nome = m[1]!.charAt(0).toUpperCase() + m[1]!.slice(1)
  return m[3] ? `${nome} ${m[2]}.${m[3]}` : `${nome} ${m[2]}`
}

const MODOS: Record<string, string> = {
  default: 'Manual',
  acceptEdits: 'Accept edits',
  plan: 'Plan',
  auto: 'Auto',
  bypassPermissions: 'Bypass',
  dontAsk: "Don't ask",
}

export const modo = (m?: string) => (m ? (MODOS[m] ?? m) : '—')

export const data = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/')
export const hora = (iso: string) => iso.slice(11, 16)

const duracao = (de: string, ate: string) => {
  const min = Math.round((Date.parse(ate) - Date.parse(de)) / 60000)
  if (min < 1) return '< 1 min'
  if (min < 60) return `${min} min`
  return `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`
}

const cerca = (texto: string) => {
  let f = '```'
  while (texto.includes(f)) f += '`'
  return `${f}text\n${texto}\n${f}`
}

const celula = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ')

type Grupo = { chave: string; prompts: number; tokens: number }

const agrupar = (regs: Registro[], chave: (r: Registro) => string): Grupo[] => {
  const g = new Map<string, Grupo>()
  for (const r of regs) {
    const k = chave(r)
    const v = g.get(k) ?? { chave: k, prompts: 0, tokens: 0 }
    v.prompts += 1
    v.tokens += totalDe(tokensDoRegistro(r))
    g.set(k, v)
  }
  return [...g.values()].sort((a, b) => b.tokens - a.tokens || b.prompts - a.prompts)
}

const nomeSessao = (id: string, rs: Registro[]) => rs.find(r => r.sessionTitle)?.sessionTitle ?? `Sessão ${id.slice(0, 8)}`

export function relatorio(registros: Registro[], projeto: string, agora: string): string {
  const L: string[] = []
  const regs = [...registros].sort((a, b) => a.ts.localeCompare(b.ts))
  const tot = regs.reduce((t, r) => soma(t, tokensDoRegistro(r)), vazio())
  const total = totalDe(tot)
  const sessoes = new Map<string, Registro[]>()
  for (const r of regs) sessoes.set(r.sessionId, [...(sessoes.get(r.sessionId) ?? []), r])

  L.push('# AgiTrace — Relatório de uso de IA', '')
  L.push('> Programa **AgiAIUsage** · Devs nativos em IA · Agibank', '')
  L.push('| | |', '| --- | --- |')
  L.push(`| **Projeto** | ${celula(projeto)} |`)
  if (regs.length > 0) L.push(`| **Período** | ${data(regs[0]!.ts)} a ${data(regs[regs.length - 1]!.ts)} |`)
  L.push(`| **Ferramenta** | Claude Code |`)
  L.push(`| **Gerado em** | ${data(agora)} às ${hora(agora)} (UTC) |`, '')

  if (regs.length === 0) {
    L.push('Nenhum prompt registrado ainda.')
    return L.join('\n') + '\n'
  }

  const modelos = agrupar(regs, r => modeloCurto(r.model))
  const efforts = agrupar(regs, r => r.effort ?? '—')
  const modos = agrupar(regs, r => modo(r.mode))

  L.push('---', '', '## 1. Resumo', '')
  L.push('| Indicador | Valor |', '| --- | ---: |')
  L.push(`| Sessões | ${sessoes.size} |`)
  L.push(`| Prompts | ${regs.length} |`)
  L.push(`| **Consumo total de tokens** | **${num(total)}** |`)
  L.push(`| Média por prompt | ${num(total / regs.length)} |`)
  L.push(`| Modelo mais usado | ${modelos[0]!.chave} |`)
  L.push(`| Modo mais usado | ${[...modos].sort((a, b) => b.prompts - a.prompts)[0]!.chave} |`, '')

  L.push('## 2. Consumo de tokens', '')
  L.push('| Tipo | Tokens | % do total |', '| --- | ---: | ---: |')
  const linhaTok = (nome: string, v: number) => L.push(`| ${nome} | ${num(v)} | ${pct(v, total)} |`)
  linhaTok('Entrada', tot.input)
  linhaTok('Saída', tot.output)
  linhaTok('Lidos do cache', tot.cacheRead)
  linhaTok('Gravados no cache', tot.cacheWrite)
  L.push(`| **Total** | **${num(total)}** | **100%** |`, '')
  const sub = regs.reduce((n, r) => n + totalDe(r.subagentTokens), 0)
  if (sub > 0) L.push(`Desse total, ${num(sub)} tokens (${pct(sub, total)}) vieram de subagentes.`, '')

  L.push('## 3. Configuração utilizada', '')
  const tabela = (titulo: string, gs: Grupo[]) => {
    L.push(`| ${titulo} | Prompts | % prompts | Tokens |`, '| --- | ---: | ---: | ---: |')
    for (const g of gs) L.push(`| ${celula(g.chave)} | ${g.prompts} | ${pct(g.prompts, regs.length)} | ${num(g.tokens)} |`)
    L.push('')
  }
  L.push('### 3.1 Modelos', '')
  tabela('Modelo', modelos)
  L.push('### 3.2 Effort', '')
  tabela('Effort', efforts)
  L.push('### 3.3 Modo de permissão', '')
  tabela('Modo', modos)

  L.push('## 4. Sessões', '')
  L.push('| # | Sessão | Data | Duração | Prompts | Tokens |', '| ---: | --- | --- | --- | ---: | ---: |')
  let i = 0
  for (const [id, rs] of sessoes) {
    i++
    const t = rs.reduce((a, r) => soma(a, tokensDoRegistro(r)), vazio())
    const fim = rs[rs.length - 1]!.ts
    L.push(`| ${i} | ${celula(nomeSessao(id, rs))} | ${data(rs[0]!.ts)} | ${duracao(rs[0]!.ts, fim)} | ${rs.length} | ${num(totalDe(t))} |`)
  }
  L.push('')

  L.push('## 5. Registro de prompts', '')
  i = 0
  for (const [id, rs] of sessoes) {
    i++
    L.push(`### Sessão ${i} · ${nomeSessao(id, rs)}`, '', `<sub>ID \`${id}\` · ${data(rs[0]!.ts)}</sub>`, '')
    let j = 0
    for (const r of rs) {
      j++
      const t = tokensDoRegistro(r)
      L.push(`#### ${i}.${j} · ${hora(r.ts)}`, '')
      L.push('| Modelo | Effort | Modo | Tokens | Entrada | Saída | Cache |', '| --- | --- | --- | ---: | ---: | ---: | ---: |')
      L.push(
        `| ${modeloCurto(r.model)} | ${r.effort ?? '—'} | ${modo(r.mode)} | **${num(totalDe(t))}** | ${num(t.input)} | ${num(t.output)} | ${num(t.cacheRead + t.cacheWrite)} |`,
        '',
      )
      const palavras = (r.prompt.trim().match(/\S+/g) ?? []).length
      const notas: string[] = [`${palavras} palavras · ${num(r.prompt.length)} caracteres`]
      if (r.subagents > 0) notas.push(`${r.subagents} subagente(s), ${num(totalDe(r.subagentTokens))} tokens incluídos`)
      if (r.source && r.source !== 'user') notas.push(`origem: ${r.source}`)
      if (r.end && r.end !== 'answer') notas.push(`turno terminou em: ${r.end}`)
      if (notas.length > 0) L.push(`_${notas.join(' · ')}_`, '')
      L.push(cerca(r.prompt), '')
    }
  }

  L.push('---', '', '## Metodologia', '')
  L.push(
    'Os dados foram capturados automaticamente pelo AgiTrace, um mod do Claude Code, a cada prompt enviado. ' +
      'Modelo e effort vêm da chamada ao modelo; o modo é o modo de permissão ativo no envio; os tokens são os ' +
      'reportados pela API ao fim de cada turno, somando o loop principal e os subagentes. ' +
      'Fonte: `.agitrace/registro.jsonl`.',
  )

  return L.join('\n') + '\n'
}
