import { relatorio } from '../../hooks/relatorio'
import type { Registro as RegistroMod } from '../../types'

import { diaKey, ehComando, modelo, modo, nomeSessao, palavras, tok, tot, type Registro } from './data'

const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase()

function baixar(nome: string, conteudo: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }))
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const nomeArquivo = (projeto: string, ext: string) => `agitrace-${slug(projeto) || 'projeto'}-${diaKey(new Date())}.${ext}`

/** O mesmo relatório formal do /agitrace-relatorio, sobre os registros filtrados. */
export function exportarMarkdown(regs: Registro[], projeto: string) {
  const completos: RegistroMod[] = regs.map(r => ({
    ...r,
    subagentTokens: r.subagentTokens ?? { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  }))
  baixar(nomeArquivo(projeto, 'md'), relatorio(completos, projeto, new Date().toISOString()), 'text/markdown;charset=utf-8')
}

/** Uma linha por prompt; separador ";" e BOM para abrir direto no Excel em pt-BR. */
export function exportarCsv(regs: Registro[], projeto: string) {
  const sessoes = new Map<string, Registro[]>()
  for (const r of regs) sessoes.set(r.sessionId, [...(sessoes.get(r.sessionId) ?? []), r])
  const cab = ['data', 'hora', 'sessao', 'modelo', 'effort', 'modo', 'tokens_total', 'entrada', 'saida', 'cache_lido', 'cache_gravado', 'subagentes', 'chamadas_ao_modelo', 'palavras', 'comando', 'prompt']
  const cel = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`
  const linhas = regs.map(r => {
    const t = tok(r)
    const d = new Date(r.ts)
    return [
      d.toLocaleDateString('pt-BR'), d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      nomeSessao(r.sessionId, sessoes.get(r.sessionId) ?? [r]), modelo(r.model), r.effort ?? '', modo(r.mode),
      tot(t), t.input, t.output, t.cacheRead, t.cacheWrite, r.subagents, r.steps, palavras(r.prompt),
      ehComando(r) ? 'sim' : 'não', r.prompt,
    ].map(cel).join(';')
  })
  baixar(nomeArquivo(projeto, 'csv'), '﻿' + [cab.map(cel).join(';'), ...linhas].join('\r\n'), 'text/csv;charset=utf-8')
}
