import { FAMILIAS, familiaDe, pixels } from './clawd'
import { diaKey, ehComando, modelo, totalRegistro, type Registro } from './data'

const W = 1200
const H = 630

const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase()

const compacto = (n: number) =>
  n >= 1e6 ? `${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}M`
  : n >= 1e3 ? `${(n / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}k`
  : String(Math.round(n))

/** Card de análise 1200×630, no formato de uma og:image, baixado como PNG. */
export async function exportarCard(regs: Registro[], projeto: string, periodo: string) {
  const prompts = regs.filter(r => !ehComando(r))
  const total = regs.reduce((n, r) => n + totalRegistro(r), 0)
  const sessoes = new Set(regs.map(r => r.sessionId)).size
  const contagem = new Map<string, number>()
  for (const r of prompts) contagem.set(r.model ?? '', (contagem.get(r.model ?? '') ?? 0) + 1)
  const principal = [...contagem].sort((a, b) => b[1] - a[1])[0]?.[0]
  const familia = familiaDe(principal)

  await Promise.all([
    document.fonts.load('600 40px "Inter Variable"'),
    document.fonts.load('400 40px "IBM Plex Mono"'),
  ]).catch(() => undefined)

  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!

  // Fundo: azul-noite do Agibank com um brilho azul vindo de baixo.
  g.fillStyle = '#050a1c'
  g.fillRect(0, 0, W, H)
  const brilho = g.createRadialGradient(640, 560, 0, 640, 560, 620)
  brilho.addColorStop(0, 'rgba(0, 51, 176, 0.55)')
  brilho.addColorStop(1, 'rgba(0, 51, 176, 0)')
  g.fillStyle = brilho
  g.fillRect(0, 0, W, H)

  // O Clawd do modelo principal, grande, saindo pelo canto.
  const desenhar = (x0: number, y0: number, px: number) => {
    for (const [x, y, cor] of pixels(familia)) {
      g.fillStyle = cor
      g.fillRect(x0 + x * px, y0 + y * px, px, px)
    }
  }
  desenhar(880, 300, 22)

  // Marca.
  desenhar(72, 60, 3.4)
  g.fillStyle = '#f5f3ef'
  g.font = '600 30px "Inter Variable", sans-serif'
  g.textBaseline = 'middle'
  g.fillText('agitrace', 140, 86)

  g.textAlign = 'right'
  g.fillStyle = '#8b93a8'
  g.font = '400 22px "Inter Variable", sans-serif'
  g.fillText(`${projeto} · ${periodo}`, W - 72, 86)

  // Número principal.
  g.textAlign = 'left'
  g.textBaseline = 'alphabetic'
  g.fillStyle = '#8b93a8'
  g.font = '400 24px "Inter Variable", sans-serif'
  g.fillText('Tokens gastos', 72, 196)
  g.fillStyle = '#f5f3ef'
  g.font = '400 132px "IBM Plex Mono", monospace'
  g.fillText(compacto(total), 64, 318)

  // Coluna de estatísticas.
  const linhas: [string, string][] = [
    ['Modelo principal', principal ? modelo(principal) : '—'],
    ['Sessões', String(sessoes)],
    ['Prompts', String(prompts.length)],
  ]
  linhas.forEach(([rotulo, valor], i) => {
    const y = [404, 482, 534][i]!
    g.textAlign = 'left'
    g.fillStyle = '#8b93a8'
    g.font = '400 22px "Inter Variable", sans-serif'
    g.fillText(rotulo, 72, y)
    g.fillStyle = '#f5f3ef'
    g.font = '400 30px "IBM Plex Mono", monospace'
    g.fillText(valor, 330, y)
  })
  if (familia !== 'outro') {
    g.fillStyle = '#8fb0ff'
    g.font = '400 18px "Inter Variable", sans-serif'
    g.fillText(FAMILIAS[familia].titulo.toLowerCase(), 330, 432)
  }

  // Rodapé.
  g.fillStyle = '#03060f'
  g.fillRect(0, H - 34, W, 34)
  g.font = '400 15px "IBM Plex Mono", monospace'
  g.textBaseline = 'middle'
  g.fillStyle = '#6b7389'
  g.fillText('medido no Claude Code', 72, H - 17)
  g.textAlign = 'right'
  g.fillStyle = '#77df40'
  g.fillText('AgiAIUsage · Agibank', W - 72, H - 17)

  const blob = await new Promise<Blob | null>(r => c.toBlob(r, 'image/png'))
  if (!blob) return
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `agitrace-card-${slug(projeto) || 'projeto'}-${diaKey(new Date())}.png`
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
