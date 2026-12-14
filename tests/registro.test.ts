import { expect, test } from 'claude-code/testing'

const uso = (input: number, output: number, model = 'claude-opus-5-5') => ({
  input_tokens: input,
  output_tokens: output,
  cache_read_input_tokens: 0,
  cache_creation_input_tokens: 0,
  model,
})

const fim = { answer: 'ok', durationMs: 1000, isAborted: false, reason: 'answer' } as const

const PAINEL = {
  plugin: 'agitrace',
  component: 'Pane',
  requestId: 'agitrace',
  props: {
    title: 'AgiTrace',
    isFocused: false,
    bodyColumns: 60,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 30 },
    view: {},
  },
} as const

const FAIXA = { plugin: 'agitrace', component: 'AbovePrompt', props: { hasSurvey: false, bodyColumns: 100 } } as const

test('registra um prompt, desenha faixa e painel, e gera o relatório', async ($, on) => {
  const arquivos = new Map<string, string>()
  const pega = (nome: string) => [...arquivos].find(([k]) => k.endsWith(nome))?.[1] ?? ''
  on('fs.exists', (_, e) => ({ value: arquivos.has(e.path) }))
  on('fs.read', (_, e) => ({ value: arquivos.get(e.path) ?? '' }))
  on('fs.write', (_, e) => {
    arquivos.set(e.path, e.text)
    return { value: undefined }
  })
  on('session.cwd', () => ({ value: '/home/x/projeto-agibank' }))
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.complete', () => ({ text: 'ok' }))
  on('command.run', () => ({ text: 'engine' }))
  on('classic.UserPromptSubmit', () => ({}))
  on('clock.now', () => ({ value: Date.UTC(2026, 11, 13, 15, 0) }))
  const loja = new Map<string, unknown>()
  on('store.get', (_, e) => ({ value: loja.get(e.key) }))
  on('store.set', (_, e) => { loja.set(e.key, e.value); return { value: undefined } })

  await $.session.start({ cwd: '/home/x/projeto-agibank', surface: 'desktop', isInteractive: true })
  await $.classic.UserPromptSubmit({
    session_id: 'sess-1',
    prompt: 'Crie a tela de login',
    permission_mode: 'plan',
    effort: { level: 'high' },
    source: 'user',
  })
  await $.turn.complete({ ...fim, turnId: 't1', agentId: 'sub-1', usage: uso(100, 50, 'claude-haiku-5-5') })
  await $.turn.complete({ ...fim, turnId: 't0', usage: uso(1000, 500) })

  const res = await $.command.run({ command: 'agitrace-relatorio', args: '' } as never)
  expect(res.text).toContain('1 sessão, 1 prompts, 1.650 tokens')

  const linha = JSON.parse(pega('.agitrace/registro.jsonl').trim())
  expect(linha.mode).toBe('plan')
  expect(linha.effort).toBe('high')
  expect(linha.model).toBe('claude-opus-5-5')
  expect(linha.subagents).toBe(1)

  const md = pega('RELATORIO-AGITRACE.md')
  expect(md).toContain('# AgiTrace — Relatório de uso de IA')
  expect(md).toContain('| **Projeto** | projeto-agibank |')
  expect(md).toContain('| **Consumo total de tokens** | **1.650** |')
  expect(md).toContain('| Opus 5.5 | high | Plan | **1.650** |')
  expect(md).toContain('Crie a tela de login')

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const painel = await $.ui.mount({ ...PAINEL, surface } as never)
    expect((await painel.find({ type: 'Text', text: /Crie a tela/ }))?.text).toBe('Crie a tela de login')
    expect(await painel.find({ type: 'Text', text: /1,7k tokens/ })).toBeDefined()
    await painel.unmount()

    const faixa = await $.ui.mount({ ...FAIXA, surface } as never)
    // Linha compacta no desenho do Ponytail: KPIs e o botão Board.
    expect((await faixa.find({ type: 'Text', text: /tokens$/ }))?.text).toBe('1,7k tokens')
    expect((await faixa.find({ type: 'Text', text: /cache$/ }))?.text).toBe('0% cache')
    expect(await faixa.find({ key: 'board' })).toBeDefined()
    if (surface === 'terminal') {
      // Detalhes abre as colunas de KPIs; Compacto volta.
      await faixa.press({ key: 'detalhes' })
      expect((await faixa.find({ type: 'Text', text: /^prompt médio$/ }))?.text).toBe('prompt médio')
      await faixa.press({ key: 'detalhes' })
    }
    await faixa.unmount()
  }
})
