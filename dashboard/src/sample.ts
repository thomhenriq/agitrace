import type { Dados, Registro } from './data'

export function amostra(): Dados {
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)]!
  const prompts = [
    'Contexto: estamos no app de extrato do Agibank (React Native + API em Kotlin).\n\nObjetivo: adicionar paginação infinita na lista de transações.\n\nRestrições:\n- manter o contrato atual da API\n- página de 30 itens\n- skeleton enquanto carrega\n\nCritério de aceite: rolar até o fim carrega a próxima página sem duplicar itens.\n\nAntes de codar, me mostre o plano em passos.',
    '/agitrace',
    'Crie a tela de login com validação de CPF',
    'Escreva testes para o serviço de pagamentos cobrindo estorno parcial, estorno total e timeout do gateway. Use os fixtures que já existem em test/fixtures/pagamentos.',
    'Refatore o módulo de extrato para usar paginação',
    'Explique por que o build quebra no CI',
    'Adicione o endpoint de saldo na API',
    'Revise este PR e aponte riscos de segurança',
    'Gere a migration para a tabela de cartões',
  ]
  const titulos = ['Tela de login', 'Testes de pagamentos', 'Paginação do extrato', 'Debug do CI', 'API de saldo']
  const regs: Registro[] = []
  for (let s = 0; s < 9; s++) {
    const dia = new Date(Date.UTC(2026, 11, 1 + s + Math.floor(rnd() * 3), 11 + Math.floor(rnd() * 9), Math.floor(rnd() * 60)))
    const id = crypto.randomUUID()
    const n = 3 + Math.floor(rnd() * 9)
    const title = pick(titulos)
    const projeto = pick(['/home/dev/agibank/app-extrato', '/home/dev/agibank/app-extrato', '/home/dev/agibank/api-pagamentos', '/home/dev/agibank/portal-cartoes'])
    for (let p = 0; p < n; p++) {
      const ts = new Date(dia.getTime() + p * (4 + rnd() * 15) * 60000)
      const sub = rnd() < 0.25
      regs.push({
        ts: ts.toISOString(), sessionId: id, sessionTitle: title, prompt: pick(prompts), source: 'user',
        mode: pick(['plan', 'acceptEdits', 'acceptEdits', 'auto', 'default']),
        model: pick(['claude-opus-5-5', 'claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5', 'claude-fable-5-2']),
        effort: pick(['high', 'medium', 'xhigh', 'low']), steps: 1 + Math.floor(rnd() * 8),
        tokens: { input: Math.floor(rnd() * 3000), output: Math.floor(1000 + rnd() * 9000), cacheRead: Math.floor(20000 + rnd() * 180000), cacheWrite: Math.floor(rnd() * 30000) },
        subagentTokens: sub ? { input: 800, output: 4000, cacheRead: 40000, cacheWrite: 6000 } : { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
        subagents: sub ? 1 : 0, projeto, end: rnd() < 0.05 ? 'aborted' : 'answer',
      })
    }
  }
  return { projeto: 'app-extrato', projetoDir: '/home/dev/agibank/app-extrato', geradoEm: new Date().toISOString(), registros: regs }
}
