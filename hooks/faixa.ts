import type { Registro } from '../types'
import { compacto, totalDe, tokensDoRegistro } from './relatorio'

/** Uma coluna dos KPIs da faixa: rótulo, valor e uma linha de apoio. */
export type Coluna = { chave: string; rotulo: string; valor: string; apoio: string; tom?: 'warning' | 'success' | 'error' }

export const ehComando = (prompt: string) =>
  /^\s*\//.test(prompt) || /^\s*<(task-notification|agent-message|system-reminder|local-command)/.test(prompt)

/** Os KPIs da sessão e do projeto, na ordem em que a faixa os mostra. */
export function kpis(lista: Registro[], projetoTokens: number, projetoPrompts: number) {
  const prompts = lista.filter(r => !ehComando(r.prompt))
  const tokens = lista.reduce((n, r) => n + totalDe(tokensDoRegistro(r)), 0)
  const t = lista.reduce(
    (a, r) => {
      const x = tokensDoRegistro(r)
      return { lido: a.lido + x.cacheRead, entrada: a.entrada + x.input + x.cacheRead + x.cacheWrite }
    },
    { lido: 0, entrada: 0 },
  )
  const palavras = prompts.length ? Math.round(prompts.reduce((n, r) => n + (r.prompt.trim().match(/\S+/g) ?? []).length, 0) / prompts.length) : 0
  const ultimo = lista[lista.length - 1]
  const cache = t.entrada ? Math.round((t.lido / t.entrada) * 100) : undefined
  const colunas: Coluna[] = [
    { chave: 'tokens', rotulo: 'tokens', valor: compacto(tokens), apoio: ultimo ? `último ${compacto(totalDe(tokensDoRegistro(ultimo)))}` : '' },
    { chave: 'prompts', rotulo: 'prompts', valor: String(prompts.length), apoio: prompts.length ? `⌀ ${compacto(tokens / prompts.length)} / prompt` : '' },
    { chave: 'palavras', rotulo: 'prompt médio', valor: `${palavras} palavras`, apoio: palavras && palavras < 8 ? 'curto: dê contexto' : '' , tom: palavras && palavras < 8 ? 'warning' : undefined },
  ]
  if (cache !== undefined) colunas.push({ chave: 'cache', rotulo: 'cache', valor: `${cache}%`, apoio: 'da entrada' })
  colunas.push({ chave: 'projeto', rotulo: 'projeto', valor: compacto(projetoTokens), apoio: `${projetoPrompts} prompts no total` })
  return { colunas, tokens, prompts: prompts.length, cache, porPrompt: lista.slice(-10).map(r => totalDe(tokensDoRegistro(r))) }
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const caber = (s: string, max: number) => (s.length > max ? `${s.slice(0, Math.max(1, max - 1))}…` : s)

const FONTE = "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif"
const ESTILO = `.l,.s{fill:#87867f;font:12px ${FONTE}}.v{fill:#1f1e1d;font:600 16px ${FONTE}}.d{stroke:#1f1e1d;stroke-opacity:.12}.b{fill:#0033b0;fill-opacity:.55}.warning{fill:#a86400}@media (prefers-color-scheme:dark){.v{fill:#ecebe6}.d{stroke:#fff;stroke-opacity:.14}.b{fill:#8fb0ff}.warning{fill:#e3a03d}}`

/**
 * As colunas em SVG para o app desktop, onde caracteres de linha quebram na
 * fonte proporcional. Mesmo desenho da faixa do Ponytail (MIT), com as barrinhas
 * dos últimos prompts na coluna de tokens.
 */
export function colunasSvg(colunas: Coluna[], porPrompt: number[], largura = 720): string {
  const altura = 64
  const w = largura / Math.max(1, colunas.length)
  const max = Math.max(...porPrompt, 0)
  let corpo = `<line class="d" x1="0" y1="0.5" x2="${largura}" y2="0.5"/>`
  colunas.forEach((c, i) => {
    const x = i * w + (i === 0 ? 0 : 12)
    const tom = c.tom ? ` ${c.tom}` : ''
    if (i > 0) corpo += `<line class="d" x1="${i * w}" y1="14" x2="${i * w}" y2="${altura - 2}"/>`
    corpo += `<text class="l" x="${x}" y="24">${esc(c.rotulo)}</text>`
    corpo += `<text class="v${tom}" x="${x}" y="44">${esc(caber(c.valor, Math.floor((w - 16) / 9)))}</text>`
    if (c.apoio) corpo += `<text class="s${tom}" x="${x}" y="61">${esc(caber(c.apoio, Math.floor((w - 16) / 6.2)))}</text>`
    if (c.chave === 'tokens' && porPrompt.length > 1 && max > 0) {
      const x0 = (i + 1) * w - 16 - porPrompt.length * 5
      porPrompt.forEach((v, j) => {
        const h = Math.max(1, Math.round((v / max) * 16))
        corpo += `<rect class="b" x="${x0 + j * 5}" y="${44 - h}" width="3" height="${h}" rx="1"/>`
      })
    }
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${largura}" height="${altura}" viewBox="0 0 ${largura} ${altura}"><style>${ESTILO}</style>${corpo}</svg>`
}
