import type { Registro } from '../types'

export const MARCADOR = '__AGITRACE_DADOS__'

/** Coloca os dados no template; `<` vira < para o JSON não fechar o <script>. */
export function montarDashboard(template: string, registros: Registro[], projeto: string, projetoDir: string, agora: string): string {
  const json = JSON.stringify({ projeto, projetoDir, geradoEm: agora, registros }).replace(/</g, '\\u003c')
  return template.split(MARCADOR).join(json)
}
