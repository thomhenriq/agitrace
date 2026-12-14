import type React from 'react'

import { cn } from '@/lib/utils'

/**
 * Clawd, o mascote do Claude Code, em pixel art: o corpo canônico (cabeça 8×2,
 * corpo com braços 12×2, base 8×2, quatro pernas) com um figurino por modelo.
 * A hierarquia aparece no tamanho e no figurino: Haiku < Sonnet < Opus < Fable.
 */

export type Familia = 'fable' | 'opus' | 'sonnet' | 'haiku' | 'outro'

export const FAMILIAS: Record<Exclude<Familia, 'outro'>, { nome: string; titulo: string; lore: string; nivel: number; escala: number }> = {
  fable: { nome: 'Fable', titulo: 'O lendário', lore: 'O mais capaz da família. Para o trabalho que vira história.', nivel: 4, escala: 1 },
  opus: { nome: 'Opus', titulo: 'O mestre', lore: 'A obra-prima. Raciocínio profundo para o trabalho pesado.', nivel: 3, escala: 0.9 },
  sonnet: { nome: 'Sonnet', titulo: 'O equilibrado', lore: 'Catorze versos de ritmo certo: velocidade e capacidade no dia a dia.', nivel: 2, escala: 0.8 },
  haiku: { nome: 'Haiku', titulo: 'O ágil', lore: 'Três versos, sem desperdício. Rápido e leve.', nivel: 1, escala: 0.68 },
}

export const ORDEM_FAMILIAS = ['fable', 'opus', 'sonnet', 'haiku'] as const

export const familiaDe = (id?: string): Familia => {
  const m = /claude-(fable|mythos|opus|sonnet|haiku)/.exec(id ?? '')
  if (!m) return 'outro'
  return m[1] === 'mythos' ? 'fable' : (m[1] as Familia)
}

type Px = [number, number, string]

const CORAL = '#D4845A'
const OLHO = '#1c1917'

// Grade 16 × 14: figurino nas linhas 0–5, Clawd nas linhas 6–13.
const CORPO: [number, number][] = []
for (let x = 4; x <= 11; x++) for (const y of [6, 7, 10, 11]) CORPO.push([x, y])
for (let x = 2; x <= 13; x++) for (const y of [8, 9]) CORPO.push([x, y])
for (const x of [4, 6, 9, 11]) for (const y of [12, 13]) CORPO.push([x, y])
const OLHOS: [number, number][] = [[5, 7], [10, 7]]

const linha = (y: number, de: number, ate: number, cor: string): Px[] =>
  Array.from({ length: ate - de + 1 }, (_, i) => [de + i, y, cor] as Px)

const FIGURINO: Record<Familia, Px[]> = {
  // Broto de três folhas: pequeno, natural, um haicai.
  haiku: [[8, 5, '#3f8f3a'], [8, 4, '#3f8f3a'], [7, 3, '#77DF40'], [9, 3, '#77DF40'], [6, 2, '#77DF40'], [10, 2, '#77DF40']],
  // Boina de poeta com a pena do soneto.
  sonnet: [
    ...linha(5, 4, 11, '#7a2e3a'), ...linha(4, 5, 10, '#7a2e3a'), [8, 3, '#7a2e3a'],
    [12, 4, '#f5f1e8'], [12, 3, '#f5f1e8'], [13, 2, '#f5f1e8'], [13, 1, '#d9d2c3'],
  ],
  // Cartola de maestro, faixa azul Agi.
  opus: [
    ...linha(5, 3, 12, '#1c1917'), ...linha(4, 5, 10, '#0033B0'),
    ...linha(3, 5, 10, '#1c1917'), ...linha(2, 5, 10, '#1c1917'), ...linha(1, 5, 10, '#1c1917'),
  ],
  // Chapéu de contador de fábulas, com estrelas.
  fable: [
    ...linha(5, 3, 12, '#000F44'), ...linha(4, 5, 10, '#000F44'), ...linha(3, 6, 9, '#000F44'),
    ...linha(2, 7, 9, '#000F44'), [8, 1, '#000F44'], [9, 1, '#000F44'], [10, 0, '#000F44'],
    [7, 4, '#FFD600'], [9, 3, '#FFD600'], [8, 2, '#FFD600'],
  ],
  outro: [],
}

const BRILHOS: [number, number][] = [[1, 2], [14, 4], [0, 6]]

/** Todos os pixels de um Clawd (figurino, corpo, olhos), para desenhar fora do SVG. */
export function pixels(familia: Familia): Px[] {
  return [
    ...FIGURINO[familia],
    ...CORPO.map(([x, y]) => [x, y, CORAL] as Px),
    ...OLHOS.map(([x, y]) => [x, y, OLHO] as Px),
    ...(familia === 'fable' ? BRILHOS.map(([x, y]) => [x, y, '#FFD600'] as Px) : []),
  ]
}

export function Clawd({ familia, className, parado, apagado, style }: { familia: Familia; className?: string; parado?: boolean; apagado?: boolean; style?: React.CSSProperties }) {
  return (
    <svg
      viewBox="0 0 16 14"
      shapeRendering="crispEdges"
      role="img"
      aria-label={familia === 'outro' ? 'Clawd' : `Clawd ${FAMILIAS[familia].nome}`}
      style={style}
      className={cn('clawd overflow-visible', `clawd-${familia}`, parado && 'clawd-parado', apagado && 'opacity-35 grayscale', className)}
    >
      <g className="clawd-corpo">
        {FIGURINO[familia].map(([x, y, c]) => <rect key={`f${x}-${y}`} x={x} y={y} width={1} height={1} fill={c} />)}
        {CORPO.map(([x, y]) => <rect key={`c${x}-${y}`} x={x} y={y} width={1} height={1} fill={CORAL} />)}
        <g className="clawd-olhos">
          {OLHOS.map(([x, y]) => <rect key={`o${x}`} x={x} y={y} width={1} height={1} fill={OLHO} />)}
        </g>
      </g>
      {familia === 'fable' && BRILHOS.map(([x, y], i) => (
        <rect key={`b${i}`} className="clawd-brilho" style={{ animationDelay: `${i * 0.5}s` }} x={x} y={y} width={1} height={1} fill="#FFD600" />
      ))}
    </svg>
  )
}
