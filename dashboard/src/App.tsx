import { Check, ChevronDown, Copy, Download, FileSpreadsheet, FileText, Folder, FolderOpen, ImageIcon, LayoutGrid, Search } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { EvilBarChart } from '@/components/evilcharts/charts/recharts-bar-chart'
import { EvilHeatmapChart, type HeatmapDatum } from '@/components/evilcharts/charts/recharts-heatmap-chart'
import type { ChartConfig } from '@/components/evilcharts/ui/recharts-chart'
import { cn } from '@/lib/utils'

import {
  comp, corModo, dataCurta, dataL, diaKey, duracao, ehComando, fmt, horaL, modelo, modo, nomeSessao,
  palavras, pct, somar, tot, tok, totalRegistro, type Dados, type Registro,
} from './data'
import { Clawd, FAMILIAS, ORDEM_FAMILIAS, familiaDe } from './clawd'
import { exportarCard } from './card'
import { exportarCsv, exportarMarkdown } from './exportar'

type Periodo = 0 | 7 | 30

const TOKENS_CONFIG = {
  cacheRead: { label: 'Cache lido', colors: { light: ['#0033b0'], dark: ['#5c8cff'] } },
  cacheWrite: { label: 'Cache gravado', colors: { light: ['#8fb0ff'], dark: ['#2b4fb0'] } },
  input: { label: 'Entrada', colors: { light: ['#3fa82a'], dark: ['#77df40'] } },
  output: { label: 'Saída', colors: { light: ['#e0a100'], dark: ['#ffd600'] } },
} satisfies ChartConfig

const HEATMAP_CONFIG = {
  valor: {
    label: 'Atividade',
    colors: { light: ['#d6e2ff', '#8fb0ff', '#3d6be0', '#0033b0'], dark: ['#13224d', '#1f3f9a', '#3d6be0', '#8fb0ff'] },
  },
} satisfies ChartConfig

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const DIAS = ['', 'seg', '', 'qua', '', 'sex', '']

const valorConfig = (label: string) =>
  ({ valor: { label, colors: { light: ['#0033b0'], dark: ['#5c8cff'] } } }) satisfies ChartConfig

const nomeProjeto = (dir: string) => dir.split('/').filter(Boolean).pop() ?? dir

export default function App({ dados }: { dados: Dados }) {
  const todos = useMemo(() => [...dados.registros].sort((a, b) => a.ts.localeCompare(b.ts)), [dados])
  const dirAtual = dados.projetoDir ?? dados.projeto
  const projetoDe = (r: Registro) => r.projeto ?? dirAtual
  const projetos = useMemo(() => {
    const m = new Map<string, Registro[]>()
    for (const r of todos) m.set(projetoDe(r), [...(m.get(projetoDe(r)) ?? []), r])
    return [...m].sort((a, b) => b[1][b[1].length - 1]!.ts.localeCompare(a[1][a[1].length - 1]!.ts))
  }, [todos])
  const sessoesTodas = useMemo(() => agruparSessoes(todos), [todos])
  const [projeto, setProjeto] = useState(() => (projetos.some(([d]) => d === dirAtual) ? dirAtual : ''))
  const [sessao, setSessao] = useState('')
  const [periodo, setPeriodo] = useState<Periodo>(0)

  const regs = useMemo(() => {
    const limite = periodo ? Date.now() - periodo * 864e5 : 0
    return todos.filter(r => (!projeto || projetoDe(r) === projeto) && (!sessao || r.sessionId === sessao) && Date.parse(r.ts) >= limite)
  }, [todos, projeto, sessao, periodo])

  const titulo = sessao
    ? nomeSessao(sessao, sessoesTodas.get(sessao) ?? [])
    : projeto ? nomeProjeto(projeto) : 'Todos os projetos'
  const rotuloPeriodo = periodo ? `últimos ${periodo} dias` : regs.length ? `${dataL(regs[0]!.ts)} a ${dataL(regs[regs.length - 1]!.ts)}` : 'sem registros'

  return (
    <div className="lg:flex">
      <Sidebar
        projetos={projetos}
        projeto={projeto}
        sessao={sessao}
        total={tot(somar(todos))}
        onProjeto={d => { setProjeto(d); setSessao('') }}
        onSessao={(d, id) => { setProjeto(d); setSessao(s => (s === id ? '' : id)) }}
        geradoEm={dados.geradoEm}
      />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 border-b border-border bg-background">
          <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
            <div className="min-w-0">
              <div className="truncate text-xs text-muted-foreground">
                {sessao ? `${nomeProjeto(projeto)} / sessão` : projeto ? 'Projeto' : `${projetos.length} projetos`} · {rotuloPeriodo}
              </div>
              <div className="truncate text-[15px] font-semibold">{titulo}</div>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <Segmentado valor={periodo} onChange={setPeriodo} opcoes={[[0, 'Tudo'], [7, '7 dias'], [30, '30 dias']]} rotulo="Período" />
              <Exportar regs={regs} projeto={titulo} periodo={periodo ? `últimos ${periodo} dias` : 'todo o período'} filtrado={!!projeto || !!sessao || periodo !== 0} />
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1240px] px-4 pt-6 pb-16 sm:px-6">
          {todos.length === 0 ? (
            <Vazio />
          ) : (
            <>
              <VisaoGeral regs={regs} />
              {regs.length > 0 && (
                <section className="mt-8" aria-labelledby="titulo-prompts">
                  <h2 id="titulo-prompts" className="mb-1 text-lg font-semibold">Prompts na íntegra</h2>
                  <p className="mb-4 text-sm text-muted-foreground">O texto exato de cada prompt, com modelo, effort, modo e consumo.</p>
                  <Prompts regs={regs} todos={todos} sessoes={sessoesTodas} />
                </section>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  )
}

function Sidebar({ projetos, projeto, sessao, total, onProjeto, onSessao, geradoEm }: {
  projetos: [string, Registro[]][]; projeto: string; sessao: string; total: number; geradoEm: string
  onProjeto: (dir: string) => void; onSessao: (dir: string, id: string) => void
}) {
  return (
    <aside className="border-b border-border bg-surface-2 lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[284px] lg:shrink-0 lg:flex-col lg:border-r lg:border-b-0">
      <div className="flex items-center gap-2.5 px-5 pt-5 pb-4">
        <Logo />
        <div className="leading-tight">
          <div className="text-[15px] font-semibold">AgiTrace</div>
          <div className="text-xs text-muted-foreground">AgiAIUsage · Agibank</div>
        </div>
      </div>
      <nav aria-label="Projetos e sessões" className="min-h-0 flex-1 overflow-y-auto px-3 pb-4 max-lg:max-h-[40vh]">
        <ItemSidebar ativo={!projeto} onClick={() => onProjeto('')} icone={<LayoutGrid className="size-4" />} rotulo="Todos os projetos" valor={comp(total)} />
        <div className="px-3 pt-5 pb-1.5 text-xs font-medium text-subtle-foreground">Projetos</div>
        <ul className="space-y-0.5">
          {projetos.map(([dir, rs]) => {
            const aberto = projeto === dir
            const sessoes = [...agruparSessoes(rs)].reverse()
            return (
              <li key={dir}>
                <ItemSidebar
                  ativo={aberto && !sessao}
                  onClick={() => onProjeto(dir)}
                  icone={aberto ? <FolderOpen className="size-4" /> : <Folder className="size-4" />}
                  rotulo={nomeProjeto(dir)}
                  valor={comp(tot(somar(rs)))}
                  titulo={dir}
                />
                {aberto && (
                  <ul className="mt-0.5 mb-2 ml-[22px] space-y-0.5 border-l border-border pl-2">
                    {sessoes.map(([id, srs]) => (
                      <li key={id}>
                        <button
                          onClick={() => onSessao(dir, id)}
                          aria-current={sessao === id ? 'true' : undefined}
                          className={cn(
                            'w-full rounded-md px-2.5 py-1.5 text-left transition-colors',
                            sessao === id ? 'cartao text-foreground' : 'text-muted-foreground hover:bg-surface/70 hover:text-foreground',
                          )}
                        >
                          <div className="truncate text-[13px] leading-5">{nomeSessao(id, srs)}</div>
                          <div className="tnum text-[11px] text-subtle-foreground">
                            {dataCurta(srs[0]!.ts)} · {srs.filter(r => !ehComando(r)).length} prompts · {comp(tot(somar(srs)))}
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      </nav>
      <p className="hidden px-5 py-4 text-[11px] leading-relaxed text-subtle-foreground lg:block">
        Gerado em {dataL(geradoEm)} às {horaL(geradoEm)} a partir de .agitrace/registro.jsonl de cada projeto.
      </p>
    </aside>
  )
}

function ItemSidebar({ ativo, onClick, icone, rotulo, valor, titulo }: { ativo: boolean; onClick: () => void; icone: ReactNode; rotulo: string; valor: string; titulo?: string }) {
  return (
    <button
      onClick={onClick}
      title={titulo}
      aria-current={ativo ? 'true' : undefined}
      className={cn(
        'flex h-9 w-full items-center gap-2.5 rounded-md px-3 text-left text-[13px] transition-colors',
        ativo ? 'cartao font-medium text-foreground' : 'text-muted-foreground hover:bg-surface/70 hover:text-foreground',
      )}
    >
      <span className={ativo ? 'text-primary' : 'text-subtle-foreground'}>{icone}</span>
      <span className="min-w-0 flex-1 truncate">{rotulo}</span>
      <span className="tnum text-xs text-subtle-foreground">{valor}</span>
    </button>
  )
}

/* ───────────────────────── Visão geral ───────────────────────── */

function VisaoGeral({ regs }: { regs: Registro[] }) {
  const T = somar(regs)
  const total = tot(T)
  const prompts = regs.filter(r => !ehComando(r))
  const nSessoes = new Set(regs.map(r => r.sessionId)).size
  const sub = regs.reduce((n, r) => n + (r.subagentTokens ? tot(r.subagentTokens) : 0), 0)
  const entrada = T.input + T.cacheRead + T.cacheWrite
  const mediaPalavras = prompts.length ? prompts.reduce((n, r) => n + palavras(r.prompt), 0) / prompts.length : 0

  const porDia = useMemo(() => {
    if (!regs.length) return []
    const m = new Map<string, { input: number; output: number; cacheRead: number; cacheWrite: number }>()
    for (const r of regs) {
      const k = diaKey(new Date(r.ts))
      const v = m.get(k) ?? { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }
      const t = tok(r)
      m.set(k, { input: v.input + t.input, output: v.output + t.output, cacheRead: v.cacheRead + t.cacheRead, cacheWrite: v.cacheWrite + t.cacheWrite })
    }
    const ini = new Date(regs[0]!.ts), fim = new Date(regs[regs.length - 1]!.ts)
    const out = []
    for (const d = new Date(ini.getFullYear(), ini.getMonth(), ini.getDate()); d <= fim; d.setDate(d.getDate() + 1)) {
      const k = diaKey(d)
      out.push({ dia: dataCurta(d.toISOString()), ...(m.get(k) ?? { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }) })
    }
    return out
  }, [regs])

  const elenco = ORDEM_FAMILIAS.map(f => {
    // Tokens e "usado" vêm de todos os registros do modelo, avisos do sistema
    // inclusive; a contagem de prompts mostra só os que a pessoa escreveu.
    const doModelo = regs.filter(r => familiaDe(r.model) === f)
    const tokens = doModelo.reduce((n, r) => n + totalRegistro(r), 0)
    const versoes = [...new Set(doModelo.map(r => modelo(r.model)))]
    return { familia: f, ...FAMILIAS[f], prompts: doModelo.filter(r => !ehComando(r)).length, tokens, versoes, usado: doModelo.length > 0 }
  })
  const porModo = contar(regs, r => modo(r.mode), false)
  const ORD = ['low', 'medium', 'high', 'xhigh', 'max']
  const porEffort = contar(regs, r => r.effort ?? '—', false).sort(
    (a, b) => (ORD.indexOf(a.nome) + 1 || 99) - (ORD.indexOf(b.nome) + 1 || 99),
  )
  const porHora = Array.from({ length: 24 }, (_, h) => ({ hora: `${h}h`, valor: 0 }))
  for (const r of regs) porHora[new Date(r.ts).getHours()]!.valor++

  if (!regs.length) return <SemDadosNoFiltro />

  const favorito = [...elenco].sort((a, b) => b.prompts - a.prompts)[0]!

  return (
    <div className="space-y-5">
      <div className="cantos">
      <section className="cartao overflow-hidden" aria-label="Resumo">
        <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)]">
          <div className="flex flex-col justify-between gap-6 p-6 sm:p-8">
            <h1 className="text-[30px] leading-[1.15] font-semibold tracking-tight text-balance sm:text-[38px]">
              <span className="tnum text-primary">{comp(total)}</span> tokens em{' '}
              <span className="tnum">{fmt(prompts.length)}</span> prompts e <span className="tnum">{nSessoes}</span>{' '}
              {nSessoes === 1 ? 'sessão' : 'sessões'}.
            </h1>
            <p className="max-w-[52ch] text-[15px] leading-relaxed text-muted-foreground">
              Quem mais trabalhou foi o <b className="font-semibold text-foreground">{favorito.nome}</b>, {favorito.titulo.toLowerCase()},
              com {fmt(favorito.prompts)} {favorito.prompts === 1 ? 'prompt' : 'prompts'}. {pct(T.cacheRead, entrada)} da entrada veio do cache.
            </p>
          </div>
          <Palco elenco={elenco} total={total} />
        </div>
        <dl className="grid grid-cols-2 border-t border-border sm:grid-cols-4">
          <Numero rotulo="Média por prompt" valor={comp(prompts.length ? total / prompts.length : 0)} detalhe="tokens" />
          <Numero rotulo="Prompt médio" valor={fmt(mediaPalavras)} detalhe="palavras" />
          <Numero rotulo="Cache aproveitado" valor={pct(T.cacheRead, entrada)} detalhe="da entrada" />
          <Numero rotulo="Subagentes" valor={pct(sub, total)} detalhe={`${comp(sub)} tokens`} />
        </dl>
      </section>
      </div>

      <Atividade regs={regs} />

      <Painel titulo="Consumo por dia" descricao="Tokens de cada dia, empilhados por tipo.">
        <EvilBarChart data={porDia} config={TOKENS_CONFIG} stackType="stacked" xDataKey="dia" className="aspect-auto h-[280px]" barRadius={3} barCategoryGap={14}>
          <EvilBarChart.Grid />
          <EvilBarChart.XAxis dataKey="dia" />
          <EvilBarChart.YAxis tickFormatter={(v: number) => comp(v)} />
          <EvilBarChart.Legend isClickable align="left" />
          <EvilBarChart.Tooltip roundness="lg" />
          <EvilBarChart.Bar dataKey="cacheRead" isClickable enableHoverHighlight />
          <EvilBarChart.Bar dataKey="cacheWrite" isClickable enableHoverHighlight />
          <EvilBarChart.Bar dataKey="input" isClickable enableHoverHighlight />
          <EvilBarChart.Bar dataKey="output" isClickable enableHoverHighlight />
        </EvilBarChart>
      </Painel>

      <Painel titulo="O elenco" descricao="Cada modelo da família Claude, do mais capaz ao mais ágil, e o quanto trabalhou aqui.">
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {elenco.map(m => (
            <li key={m.familia} className={cn('rounded-lg border border-border bg-surface-2/60 p-4', !m.usado && 'opacity-70')}>
              <div className="flex items-end gap-3">
                <div className="grid h-16 w-16 shrink-0 place-items-end justify-center rounded-md bg-surface">
                  <Clawd familia={m.familia} apagado={!m.usado} parado={!m.usado} className="mb-1" style={{ width: `${m.escala * 56}px` }} />
                </div>
                <div className="min-w-0">
                  <div className="text-base leading-tight font-semibold">{m.nome}</div>
                  <div className="text-xs text-muted-foreground">{m.titulo} · nível {m.nivel} de 4</div>
                </div>
              </div>
              <p className="mt-3 text-[13px] leading-snug text-muted-foreground">{m.lore}</p>
              <div className="mt-3 flex items-baseline justify-between gap-2 text-sm">
                <span className="tnum font-semibold">{m.usado ? `${comp(m.tokens)} tokens` : 'Não usado'}</span>
                {m.usado && <span className="tnum text-xs text-muted-foreground">{m.prompts ? `${fmt(m.prompts)} prompts · ` : ""}{pct(m.tokens, total)}</span>}
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: pct(m.tokens, total).replace(',', '.') }} />
              </div>
              {m.versoes.length > 0 && <div className="mt-2 text-[11px] text-subtle-foreground">{m.versoes.join(', ')}</div>}
            </li>
          ))}
        </ul>
      </Painel>

      <div className="grid gap-5 md:grid-cols-3">
        <Painel titulo="Modo de permissão" descricao="Prompts enviados em cada modo.">
          <BarrasH dados={porModo.map(g => ({ nome: g.nome, valor: g.prompts }))} rotulo="Prompts" />
        </Painel>
        <Painel titulo="Effort" descricao="Prompts por nível de effort.">
          <BarrasH dados={porEffort.map(g => ({ nome: g.nome, valor: g.prompts }))} rotulo="Prompts" />
        </Painel>
        <Painel titulo="Horário de uso" descricao="Prompts por hora do dia, no seu fuso.">
          <EvilBarChart data={porHora} config={valorConfig('Prompts')} className="aspect-auto h-[180px]" barRadius={2}>
            <EvilBarChart.XAxis dataKey="hora" interval={5} />
            <EvilBarChart.Tooltip roundness="lg" />
            <EvilBarChart.Bar dataKey="valor" enableHoverHighlight />
          </EvilBarChart>
        </Painel>
      </div>
    </div>
  )
}

/** Os quatro Clawds no palco pontilhado, do mais capaz ao mais ágil. */
function Palco({ elenco, total }: { elenco: { familia: (typeof ORDEM_FAMILIAS)[number]; nome: string; escala: number; prompts: number; tokens: number; usado: boolean }[]; total: number }) {
  return (
    <div className="palco relative flex items-end justify-center gap-3 border-t border-border bg-primary-soft/40 px-4 pt-10 pb-6 sm:gap-6 lg:border-t-0 lg:border-l">
      {elenco.map(m => (
        <figure key={m.familia} className="flex min-w-0 flex-col items-center gap-2">
          <Clawd familia={m.familia} apagado={!m.usado} parado={!m.usado} style={{ width: `calc(${m.escala} * min(116px, 17vw))` }} />
          <div className="h-1 w-[80%] rounded-full bg-foreground/10" aria-hidden />
          <figcaption className="text-center">
            <div className="text-sm font-semibold">{m.nome}</div>
            <div className="tnum text-[11px] text-muted-foreground">{m.usado ? pct(m.tokens, total) : '—'}</div>
          </figcaption>
        </figure>
      ))}
    </div>
  )
}

function Atividade({ regs }: { regs: Registro[] }) {
  const [metrica, setMetrica] = useState<'tokens' | 'prompts'>('tokens')
  const { dados, range } = useMemo(() => {
    const m = new Map<string, number>()
    for (const r of regs) {
      if (metrica === 'prompts' && ehComando(r)) continue
      const k = diaKey(new Date(r.ts))
      m.set(k, (m.get(k) ?? 0) + (metrica === 'tokens' ? totalRegistro(r) : 1))
    }
    const dados: HeatmapDatum[] = [...m].map(([date, value]) => ({ date, value }))
    const ultimo = new Date(Math.max(Date.now(), regs.length ? Date.parse(regs[regs.length - 1]!.ts) : 0))
    const primeiro = new Date(Math.min(ultimo.getTime() - 364 * 864e5, regs.length ? Date.parse(regs[0]!.ts) : Infinity))
    return { dados, range: [diaKey(primeiro), diaKey(ultimo)] as [string, string] }
  }, [regs, metrica])
  const dias = dados.length
  return (
    <section className="cartao min-w-0 px-5 pt-4 pb-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold">Atividade</h2>
          <p className="text-xs text-muted-foreground">
            {metrica === 'tokens' ? 'Tokens' : 'Prompts'} por dia · IA usada em {dias} {dias === 1 ? 'dia' : 'dias'}
          </p>
        </div>
        <Segmentado valor={metrica} onChange={setMetrica} opcoes={[['tokens', 'Tokens'], ['prompts', 'Prompts']]} rotulo="Métrica do mapa" />
      </div>
      <div className="overflow-x-auto overflow-y-hidden">
        <div className="min-w-[640px]">
          <EvilHeatmapChart key={metrica} data={dados} config={HEATMAP_CONFIG} range={range} weekStart="monday" className="aspect-auto h-[150px] w-full">
            <EvilHeatmapChart.Cell dataKey="valor" radius={3} gap={3} />
            <EvilHeatmapChart.MonthLabel labels={MESES} />
            <EvilHeatmapChart.DayLabel labels={DIAS} />
            <EvilHeatmapChart.Tooltip
              roundness="lg"
              dateFormatter={d => new Date(d + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' })}
              valueFormatter={v => (metrica === 'tokens' ? `${fmt(v)} tokens` : `${v} ${v === 1 ? 'prompt' : 'prompts'}`)}
            />
            <EvilHeatmapChart.Legend align="right" lessLabel="Menos" moreLabel="Mais" />
          </EvilHeatmapChart>
        </div>
      </div>
    </section>
  )
}

function BarrasH({ dados, rotulo, formato = fmt }: { dados: { nome: string; valor: number }[]; rotulo: string; formato?: (n: number) => string }) {
  const altura = Math.max(96, dados.length * 36 + 8)
  return (
    <div style={{ height: altura }}>
    <EvilBarChart data={dados} config={valorConfig(rotulo)} layout="horizontal" className="aspect-auto h-full" barRadius={4}>
      <EvilBarChart.XAxis dataKey="valor" hide />
      <EvilBarChart.YAxis dataKey="nome" width={104} tick={{ fill: 'var(--foreground)', fontSize: 12 }} />
      <EvilBarChart.Tooltip roundness="lg" />
      <EvilBarChart.Bar
        dataKey="valor"
        enableHoverHighlight
        barProps={{ dataKey: 'valor', maxBarSize: 18, label: { position: 'right', formatter: (v: unknown) => formato(Number(v)), fill: 'var(--muted-foreground)', fontSize: 12 } }}
      />
    </EvilBarChart>
    </div>
  )
}

/* ───────────────────────── Prompts ───────────────────────── */

type Ordem = 'recentes' | 'antigos' | 'tokens' | 'longos'

function Prompts({ regs, todos, sessoes }: { regs: Registro[]; todos: Registro[]; sessoes: Map<string, Registro[]> }) {
  const [busca, setBusca] = useState('')
  const [ordem, setOrdem] = useState<Ordem>('recentes')
  const [comandos, setComandos] = useState(false)
  const numero = useMemo(() => new Map(todos.map((r, i) => [r, i + 1])), [todos])

  const q = busca.trim().toLowerCase()
  const ocultos = regs.filter(ehComando).length
  const lista = regs
    .filter(r => (comandos || !ehComando(r)) && (!q || r.prompt.toLowerCase().includes(q)))
    .sort(
      ordem === 'recentes' ? (a, b) => b.ts.localeCompare(a.ts)
      : ordem === 'antigos' ? (a, b) => a.ts.localeCompare(b.ts)
      : ordem === 'tokens' ? (a, b) => totalRegistro(b) - totalRegistro(a)
      : (a, b) => b.prompt.length - a.prompt.length,
    )

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle-foreground" />
          <input
            type="search"
            value={busca}
            onChange={e => setBusca(e.target.value)}
            placeholder="Buscar no texto dos prompts"
            aria-label="Buscar no texto dos prompts"
            className="h-9 w-full rounded-md border border-border bg-surface pr-3 pl-9 text-sm outline-none focus:border-primary"
          />
        </label>
        <Select valor={ordem} onChange={v => setOrdem(v as Ordem)} rotulo="Ordenar">
          <option value="recentes">Mais recentes</option>
          <option value="antigos">Mais antigos</option>
          <option value="tokens">Mais tokens</option>
          <option value="longos">Mais longos</option>
        </Select>
        <label className="flex h-9 cursor-pointer items-center gap-2 rounded-md border border-border bg-surface px-3 text-sm text-muted-foreground select-none">
          <input type="checkbox" checked={comandos} onChange={e => setComandos(e.target.checked)} className="accent-[var(--primary)]" />
          Mostrar comandos e avisos
        </label>
      </div>
      <p className="mb-3 text-sm text-muted-foreground">
        {fmt(lista.length)} {lista.length === 1 ? 'prompt' : 'prompts'}
        {!comandos && ocultos > 0 && ` · ${ocultos} ${ocultos === 1 ? 'comando oculto' : 'comandos ocultos'}`}
      </p>
      {lista.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-sm text-muted-foreground">
          Nenhum prompt contém “{busca}”. Tente outra palavra ou limpe a busca.
        </div>
      ) : (
        <ol className="cartao divide-y divide-border overflow-hidden">
          {lista.map(r => (
            <PromptItem key={`${r.sessionId}-${r.ts}`} r={r} n={numero.get(r) ?? 0} sessao={nomeSessao(r.sessionId, sessoes.get(r.sessionId) ?? [r])} busca={q} />
          ))}
        </ol>
      )}
    </div>
  )
}

function PromptItem({ r, n, sessao, busca }: { r: Registro; n: number; sessao: string; busca: string }) {
  const [aberto, setAberto] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const longo = r.prompt.split('\n').length > 14 || r.prompt.length > 1200
  const t = totalRegistro(r)
  const extra = [
    r.subagents ? `${r.subagents} subagente${r.subagents > 1 ? 's' : ''}` : '',
    r.steps ? `${r.steps} chamada${r.steps > 1 ? 's' : ''} ao modelo` : '',
    r.end && r.end !== 'answer' ? (r.end === 'aborted' ? 'interrompido' : r.end) : '',
  ].filter(Boolean)

  return (
    <li className="px-5 py-4">
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="tnum text-sm font-semibold">#{n}</span>
        <span className="tnum text-sm text-muted-foreground">{dataL(r.ts)} {horaL(r.ts)}</span>
        <span className="truncate text-sm text-muted-foreground">{sessao}</span>
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <Etiqueta>{modelo(r.model)}</Etiqueta>
          <Etiqueta>effort <b className="font-medium text-foreground">{r.effort ?? '—'}</b></Etiqueta>
          <Etiqueta><span className="size-2 rounded-full" style={{ background: corModo(r.mode) }} />{modo(r.mode)}</Etiqueta>
          <Etiqueta><b className="tnum font-medium text-foreground">{fmt(t)}</b> tokens</Etiqueta>
        </div>
      </div>
      <div className="relative">
        <pre className={cn('max-w-[86ch] font-mono text-[13px] leading-[1.65] break-words whitespace-pre-wrap text-foreground', longo && !aberto && 'max-h-[300px] overflow-hidden')}>
          <Destaque texto={r.prompt} busca={busca} />
        </pre>
        {longo && !aberto && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-surface to-transparent" />}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-subtle-foreground">
        <span className="tnum">{fmt(palavras(r.prompt))} palavras · {fmt(r.prompt.length)} caracteres{extra.length ? ` · ${extra.join(' · ')}` : ''}</span>
        <div className="ml-auto flex gap-1">
          {longo && (
            <BotaoTexto onClick={() => setAberto(v => !v)}>
              <ChevronDown className={cn('size-3.5 transition-transform', aberto && 'rotate-180')} />
              {aberto ? 'Recolher' : 'Ler tudo'}
            </BotaoTexto>
          )}
          <BotaoTexto
            onClick={() => navigator.clipboard?.writeText(r.prompt).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 1400) })}
          >
            {copiado ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            {copiado ? 'Copiado' : 'Copiar'}
          </BotaoTexto>
        </div>
      </div>
    </li>
  )
}

function Destaque({ texto, busca }: { texto: string; busca: string }) {
  if (!busca) return <>{texto}</>
  const partes: ReactNode[] = []
  const baixo = texto.toLowerCase()
  let i = 0
  for (let j = baixo.indexOf(busca); j !== -1; j = baixo.indexOf(busca, i)) {
    partes.push(texto.slice(i, j), <mark key={j} className="rounded-[2px] bg-[#eda100]/35 text-inherit">{texto.slice(j, j + busca.length)}</mark>)
    i = j + busca.length
  }
  partes.push(texto.slice(i))
  return <>{partes}</>
}

/* ───────────────────────── Sessões ───────────────────────── */

/* ───────────────────────── Peças ───────────────────────── */

function Exportar({ regs, projeto, periodo, filtrado }: { regs: Registro[]; projeto: string; periodo: string; filtrado: boolean }) {
  const [aberto, setAberto] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!aberto) return
    const fora = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setAberto(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false) }
    document.addEventListener('mousedown', fora)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', fora); document.removeEventListener('keydown', esc) }
  }, [aberto])
  const vazio = regs.length === 0
  const opcao = (icone: ReactNode, titulo: string, detalhe: string, acao: () => void) => (
    <button
      role="menuitem"
      disabled={vazio}
      onClick={() => { acao(); setAberto(false) }}
      className="flex w-full items-start gap-3 rounded-md px-3 py-2.5 text-left transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span className="mt-0.5 text-muted-foreground">{icone}</span>
      <span>
        <span className="block text-sm font-medium">{titulo}</span>
        <span className="block text-xs text-muted-foreground">{detalhe}</span>
      </span>
    </button>
  )
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setAberto(v => !v)}
        aria-haspopup="menu"
        aria-expanded={aberto}
        className="botao-primario inline-flex h-9 items-center gap-2 rounded-md px-3 text-sm font-medium whitespace-nowrap transition-[filter] hover:brightness-110"
      >
        <Download className="size-4" />
        <span className="max-sm:sr-only">Exportar relatório</span>
      </button>
      {aberto && (
        <div role="menu" className="absolute top-full right-0 z-30 mt-2 w-[300px] rounded-lg border border-border bg-popover p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.12)]">
          {opcao(<ImageIcon className="size-4" />, 'Card de análise (.png)', 'Imagem 1200×630 para compartilhar: projeto, modelo principal, tokens e sessões.', () => void exportarCard(regs, projeto, periodo))}
          {opcao(<FileText className="size-4" />, 'Relatório (.md)', 'Documento formal com resumo, configuração, sessões e prompts na íntegra.', () => exportarMarkdown(regs, projeto))}
          {opcao(<FileSpreadsheet className="size-4" />, 'Planilha (.csv)', 'Uma linha por prompt, abre no Excel ou no Google Sheets.', () => exportarCsv(regs, projeto))}
          <p className="border-t border-border px-3 pt-2 pb-1 text-xs text-subtle-foreground">
            {vazio ? 'Nada para exportar com os filtros atuais.' : filtrado ? `Exporta só o que está filtrado: ${regs.length} registros.` : `Exporta todos os ${regs.length} registros.`}
          </p>
        </div>
      )}
    </div>
  )
}

function Logo() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
      <rect width="24" height="24" rx="6" fill="var(--primary)" />
      <path d="M5 15.5h3l2-6 3.5 9 2.2-5.5H19" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function Numero({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe: string }) {
  return (
    <div className="border-border px-6 py-4 [&:not(:first-child)]:border-l max-sm:[&:nth-child(3)]:border-l-0 max-sm:[&:nth-child(n+3)]:border-t">
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className="tnum mt-1 text-xl font-semibold tracking-tight">{valor} <span className="text-xs font-normal text-subtle-foreground">{detalhe}</span></dd>
    </div>
  )
}

function Painel({ titulo, descricao, children }: { titulo: string; descricao: string; children: ReactNode }) {
  return (
    <section className="cartao min-w-0 px-5 pt-4 pb-3">
      <h2 className="text-[15px] font-semibold">{titulo}</h2>
      <p className="mb-3 text-xs text-muted-foreground">{descricao}</p>
      {children}
    </section>
  )
}

function Etiqueta({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-md border border-border bg-surface-2 px-2 text-xs whitespace-nowrap text-muted-foreground">
      {children}
    </span>
  )
}

function BotaoTexto({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
      {children}
    </button>
  )
}

function Select({ valor, onChange, rotulo, children }: { valor: string; onChange: (v: string) => void; rotulo: string; children: ReactNode }) {
  return (
    <label className="relative">
      <span className="sr-only">{rotulo}</span>
      <select
        value={valor}
        onChange={e => onChange(e.target.value)}
        className="h-9 w-full appearance-none truncate sm:w-auto sm:max-w-[240px] rounded-md border border-border bg-surface pr-8 pl-3 text-sm outline-none focus:border-primary"
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-subtle-foreground" />
    </label>
  )
}

function SelectSessao({ valor, onChange, sessoes }: { valor: string; onChange: (v: string) => void; sessoes: Map<string, Registro[]> }) {
  return (
    <Select valor={valor} onChange={onChange} rotulo="Sessão">
      <option value="">Todas as sessões</option>
      {[...sessoes].reverse().map(([id, rs]) => (
        <option key={id} value={id}>{nomeSessao(id, rs)} · {dataL(rs[0]!.ts)}</option>
      ))}
    </Select>
  )
}

function Segmentado<T extends string | number>({ valor, onChange, opcoes, rotulo }: { valor: T; onChange: (v: T) => void; opcoes: [T, string][]; rotulo: string }) {
  return (
    <div role="group" aria-label={rotulo} className="inline-flex h-9 rounded-md border border-border bg-surface p-0.5">
      {opcoes.map(([v, nome]) => (
        <button
          key={String(v)}
          onClick={() => onChange(v)}
          aria-pressed={valor === v}
          className={cn('rounded-[5px] px-2.5 text-sm whitespace-nowrap transition-colors sm:px-3', valor === v ? 'bg-primary-soft font-medium text-primary' : 'text-muted-foreground hover:text-foreground')}
        >
          {nome}
        </button>
      ))}
    </div>
  )
}

function Vazio() {
  return (
    <div className="mx-auto max-w-md rounded-xl border border-dashed border-border px-8 py-16 text-center">
      <h2 className="text-base font-semibold">Nenhum prompt registrado ainda</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Com o AgiTrace ativo, cada prompt enviado no Claude Code neste projeto entra em .agitrace/registro.jsonl. Gere o dashboard de novo depois de usar a IA.
      </p>
    </div>
  )
}

function SemDadosNoFiltro() {
  return (
    <div className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-sm text-muted-foreground">
      Nada registrado nesse período ou sessão. Escolha “Tudo” ou outra sessão no topo.
    </div>
  )
}

/* ───────────────────────── Dados ───────────────────────── */

function agruparSessoes(rs: Registro[]) {
  const m = new Map<string, Registro[]>()
  for (const r of rs) m.set(r.sessionId, [...(m.get(r.sessionId) ?? []), r])
  return m
}

function contar(rs: Registro[], chave: (r: Registro) => string, porTokens: boolean) {
  const m = new Map<string, { nome: string; prompts: number; tokens: number }>()
  for (const r of rs) {
    if (ehComando(r)) continue
    const k = chave(r)
    const v = m.get(k) ?? { nome: k, prompts: 0, tokens: 0 }
    v.prompts++
    v.tokens += totalRegistro(r)
    m.set(k, v)
  }
  return [...m.values()].sort((a, b) => (porTokens ? b.tokens - a.tokens : b.prompts - a.prompts))
}
