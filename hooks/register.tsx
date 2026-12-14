import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Atual, Registro, Tokens } from '../types'
import {
  compacto,
  hora,
  ler,
  modeloCurto,
  modo,
  num,
  relatorio,
  soma,
  tokensDoRegistro,
  totalDe,
  vazio,
} from './relatorio'
import { montarDashboard } from './dashboard'

const ARQUIVO = '.agitrace/registro.jsonl'
const RELATORIO = 'RELATORIO-AGITRACE.md'
const PAINEL = 'agitrace'
const DASHBOARD = '.agitrace/dashboard.html'

const totais = atom(
  { plugin: 'agitrace', key: 'totais' } as const,
  { sessionPrompts: 0, sessionTokens: 0, projectPrompts: 0, projectTokens: 0 },
  { shape: 'totais-1' },
)
const atual = atom({ plugin: 'agitrace', key: 'atual' } as const, {} as Atual, { shape: 'atual-1' })
const sessao = atom({ plugin: 'agitrace', key: 'sessao' } as const, [] as Registro[], { shape: 'sessao-1' })

type Uso = {
  input_tokens: number
  output_tokens: number
  cache_read_input_tokens: number
  cache_creation_input_tokens: number
}

const tokensDe = (u?: Uso): Tokens =>
  u
    ? {
        input: u.input_tokens,
        output: u.output_tokens,
        cacheRead: u.cache_read_input_tokens,
        cacheWrite: u.cache_creation_input_tokens,
      }
    : vazio()

const COR_MODO: Record<string, 'planMode' | 'autoAccept' | 'permission' | 'warning' | 'error'> = {
  plan: 'planMode',
  acceptEdits: 'autoAccept',
  auto: 'permission',
  default: 'warning',
  bypassPermissions: 'error',
}

async function lerArquivo($: EngineInterface): Promise<string> {
  return (await $.fs.exists(ARQUIVO)) ? await $.fs.read(ARQUIVO) : ''
}

// Prompt em andamento no loop principal: preenchido pelo hook do prompt,
// completado pelos passos do turno e gravado quando o turno termina.
let pendente: Registro | null = null
// Grava em fila para que dois turnos seguidos não se atropelem no arquivo.
let fila: Promise<unknown> = Promise.resolve()

async function anexar($: EngineInterface, r: Registro): Promise<void> {
  const conteudo = await lerArquivo($)
  const sep = conteudo === '' || conteudo.endsWith('\n') ? '' : '\n'
  await $.fs.write(ARQUIVO, `${conteudo}${sep}${JSON.stringify(r)}\n`)
  const t = totalDe(tokensDoRegistro(r))
  await update($, totais, v => ({
    sessionPrompts: v.sessionPrompts + 1,
    sessionTokens: v.sessionTokens + t,
    projectPrompts: v.projectPrompts + 1,
    projectTokens: v.projectTokens + t,
  }))
  await update($, sessao, lista => [...lista, r].slice(-200))
}

function gravar($: EngineInterface, r: Registro): void {
  fila = fila
    .then(() => anexar($, r))
    .catch(err => $.ui.log(`AgiTrace: falha ao gravar ${ARQUIVO}: ${String(err)}`))
}

async function gerarRelatorio($: EngineInterface): Promise<string> {
  await fila
  const cwd = await $.session.cwd()
  const projeto = cwd.split('/').filter(Boolean).pop() ?? cwd
  const regs = ler(await lerArquivo($))
  await $.fs.write(RELATORIO, relatorio(regs, projeto, new Date(await $.clock.now()).toISOString()))
  const tot = regs.reduce((t, r) => soma(t, tokensDoRegistro(r)), vazio())
  const n = new Set(regs.map(r => r.sessionId)).size
  return `${RELATORIO} gerado: ${n} ${n === 1 ? 'sessão' : 'sessões'}, ${regs.length} prompts, ${num(totalDe(tot))} tokens.`
}

/** Pastas onde o AgiTrace já registrou algo, guardadas entre sessões. */
async function projetosConhecidos($: EngineInterface): Promise<string[]> {
  const v = await $.store.get('projetos').catch(() => undefined)
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
}

async function lembrarProjeto($: EngineInterface, dir: string): Promise<void> {
  const lista = await projetosConhecidos($)
  if (!lista.includes(dir)) await $.store.set('projetos', [...lista, dir]).catch(() => undefined)
}

/** Os registros de todos os projetos conhecidos, cada um marcado com a pasta de onde veio. */
async function registrosDeTodos($: EngineInterface, cwd: string): Promise<Registro[]> {
  const dirs = [...new Set([cwd, ...(await projetosConhecidos($))])]
  const todos: Registro[] = []
  for (const dir of dirs) {
    const arq = `${dir}/${ARQUIVO}`
    const texto = (await $.fs.exists(arq).catch(() => false)) ? await $.fs.read(arq).catch(() => '') : ''
    for (const r of ler(texto)) todos.push({ ...r, projeto: dir })
  }
  return todos
}

async function gerarDashboard($: EngineInterface): Promise<string> {
  await fila
  const cwd = await $.session.cwd()
  const projeto = cwd.split('/').filter(Boolean).pop() ?? cwd
  const template = await $.fs.read(`${$.plugin.root}/assets/dashboard.html`)
  const regs = await registrosDeTodos($, cwd)
  await $.fs.write(DASHBOARD, montarDashboard(template, regs, projeto, cwd, new Date(await $.clock.now()).toISOString()))
  const caminho = `${cwd}/${DASHBOARD}`
  const { platform } = await $.session.info()
  // O abridor roda solto, em segundo plano, com a saída descartada: senão o
  // $.process.run espera o navegador (o Firefox herda a saída do xdg-open) e o
  // clique fica parado até o timeout.
  const abridor = platform === 'macos' ? 'open' : platform === 'wsl' ? 'wslview' : 'xdg-open'
  const abrir =
    platform === 'windows'
      ? ['cmd', '/c', 'start', '', caminho]
      : ['sh', '-c', `command -v ${abridor} >/dev/null && (${abridor} "$1" >/dev/null 2>&1 &)`, 'sh', caminho]
  const aberto = await $.process.run(abrir, { timeoutMs: 5000 }).then(r => r.exitCode === 0).catch(() => false)
  return aberto
    ? `Dashboard aberto no navegador (${DASHBOARD}, ${regs.length} prompts de ${new Set(regs.map(r => r.projeto)).size} projetos).`
    : `Dashboard gerado em ${caminho}. Abra o arquivo no navegador.`
}

async function botaoRelatorio($: EngineInterface): Promise<void> {
  $.ui.toast(await gerarRelatorio($))
}

async function botaoDashboard($: EngineInterface): Promise<void> {
  $.ui.toast(await gerarDashboard($))
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'agitrace',
      description: 'AgiTrace: abre o painel com os prompts, modelos e tokens desta sessão',
    })
    await $.command.register({
      name: 'agitrace-dashboard',
      description: 'AgiTrace: abre no navegador o dashboard com todas as métricas do projeto',
    })
    await $.command.register({
      name: 'agitrace-relatorio',
      description: `AgiTrace: gera ${RELATORIO} com o registro de uso de IA do projeto`,
    })
    const cwd = await $.session.cwd()
    await lembrarProjeto($, cwd)
    const regs = ler(await lerArquivo($).catch(() => ''))
    const projectTokens = regs.reduce((n, r) => n + totalDe(tokensDoRegistro(r)), 0)
    // Um reload no meio da sessão mantém a contagem da sessão.
    await update($, totais, v => ({ ...v, projectPrompts: regs.length, projectTokens }))
    return next(e)
  })

  on('classic.UserPromptSubmit', async ($, e, next) => {
    if (e.agent_id === undefined) {
      pendente = {
        ts: new Date(await $.clock.now()).toISOString(),
        sessionId: e.session_id,
        sessionTitle: e.session_title,
        prompt: e.prompt,
        source: e.source,
        mode: e.permission_mode,
        effort: e.effort?.level,
        steps: 0,
        tokens: vazio(),
        subagentTokens: vazio(),
        subagents: 0,
      }
      const mode = e.permission_mode
      await update($, atual, v => ({ ...v, mode }))
    }
    return next(e)
  })

  on('turn.step', async function* ($, e, next) {
    if (pendente && e.agentId === undefined) {
      pendente.model = e.model
      if (e.effort !== undefined) pendente.effort = String(e.effort)
      pendente.steps += 1
      const model = e.model
      const effort = pendente.effort
      await update($, atual, v => ({ ...v, model, effort }))
    }
    return yield* next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const r = pendente
    if (r) {
      if (e.agentId !== undefined) {
        r.subagentTokens = soma(r.subagentTokens, tokensDe(e.usage))
        r.subagents += 1
      } else {
        r.tokens = soma(r.tokens, tokensDe(e.usage))
        r.model = e.usage?.model ?? r.model
        r.end = e.reason
        pendente = null
        gravar($, r)
      }
    }
    return next(e)
  })

  on('command.run', { command: 'agitrace' }, async $ => {
    await $.ui.open({ id: PAINEL, title: 'AgiTrace' })
    return { text: 'Painel do AgiTrace aberto.' }
  })

  on('command.run', { command: 'agitrace-dashboard' }, async $ => ({ text: await gerarDashboard($) }))

  on('command.run', { command: 'agitrace-relatorio' }, async $ => ({ text: await gerarRelatorio($) }))

  // Faixa acima do prompt: marca · configuração atual · sessão · projeto.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const t = await read($, totais)
    const a = await read($, atual)
    if (e.props.hasSurvey || (t.projectPrompts === 0 && !a.model)) return next(e)
    const { Box, Text, Button } = $.ui.resolve(e)
    const sep = <Text dimColor> │ </Text>
    return (
      <Box flexDirection="row">
        <Text color="suggestion" bold>
          ◆ AgiTrace
        </Text>
        {sep}
        <Text>{modeloCurto(a.model)}</Text>
        <Text dimColor> · </Text>
        <Text>{a.effort ?? '—'}</Text>
        <Text dimColor> · </Text>
        <Text color={COR_MODO[a.mode ?? ''] ?? 'text'}>{modo(a.mode)}</Text>
        {sep}
        <Text dimColor>sessão </Text>
        <Text bold>{compacto(t.sessionTokens)}</Text>
        <Text dimColor> ({t.sessionPrompts}p)</Text>
        {sep}
        <Text dimColor>projeto </Text>
        <Text bold>{compacto(t.projectTokens)}</Text>
        <Text dimColor> ({t.projectPrompts}p) </Text>
        <Button key="dashboard" label="Dashboard ↗" onPress={() => botaoDashboard($)} />
      </Box>
    )
  })

  // Painel: totais no topo, prompts da sessão (mais recente primeiro), botão do relatório.
  on('ui.render', { component: 'Pane', requestId: PAINEL }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const t = await read($, totais)
    const lista = [...(await read($, sessao))].reverse()
    const largura = Math.max(20, e.props.bodyColumns)
    const caberem = Math.max(1, Math.floor(((e.viewport?.rows ?? 30) - 8) / 3))
    const resumo = (rotulo: string, tokens: number, prompts: number) => (
      <Box flexDirection="column">
        <Text dimColor>{rotulo}</Text>
        <Text bold>{compacto(tokens)} tokens</Text>
        <Text dimColor>{prompts} prompts</Text>
      </Box>
    )

    return (
      <Box flexDirection="column">
        <Box flexDirection="row" gap={4}>
          {resumo('SESSÃO', t.sessionTokens, t.sessionPrompts)}
          {resumo('PROJETO', t.projectTokens, t.projectPrompts)}
        </Box>
        <Text dimColor>{'─'.repeat(Math.min(largura, 60))}</Text>
        {lista.length === 0 && <Text dimColor>Nenhum prompt registrado nesta sessão ainda.</Text>}
        {lista.slice(0, caberem).map(r => (
          <Box flexDirection="column" marginBottom={1}>
            <Box flexDirection="row">
              <Text dimColor>{hora(r.ts)} </Text>
              <Text>{modeloCurto(r.model)}</Text>
              <Text dimColor> · {r.effort ?? '—'} · </Text>
              <Text color={COR_MODO[r.mode ?? ''] ?? 'text'}>{modo(r.mode)}</Text>
              <Text dimColor> · </Text>
              <Text bold>{compacto(totalDe(tokensDoRegistro(r)))}</Text>
            </Box>
            <Text dimColor maxLines={1} wrap="truncate-end">
              {r.prompt.replace(/\s+/g, ' ')}
            </Text>
          </Box>
        ))}
        {lista.length > caberem && <Text dimColor>+ {lista.length - caberem} prompts anteriores no relatório</Text>}
        <Box marginTop={1} flexDirection="row" gap={2}>
          <Button key="dashboard" variant="primary" label="Abrir dashboard" onPress={() => botaoDashboard($)} />
          <Button key="relatorio" label="Gerar relatório" onPress={() => botaoRelatorio($)} />
        </Box>
      </Box>
    )
  })
}
