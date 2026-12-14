# AgiTrace

Registro automático do uso de IA no Claude Code, feito para o programa **AgiAIUsage** (devs nativos em IA do Agibank).

O programa pede que cada dev informe os prompts que usou, o modelo, o effort, o modo e o consumo de tokens. O AgiTrace anota tudo isso sozinho a cada prompt, sem você copiar nada à mão, e no fim gera o relatório e um dashboard para entregar.

## O que ele registra

A cada prompt enviado no Claude Code, uma linha em `.agitrace/registro.jsonl`, na raiz do projeto:

| Campo | Exemplo |
| --- | --- |
| Prompt | o texto exato que você enviou, com quebras de linha e trechos colados |
| Modelo | Opus 5.5, Sonnet 5.5, Haiku 5.5 |
| Effort | low, medium, high, xhigh, max |
| Modo | Manual, Accept edits, Plan, Auto |
| Tokens | entrada, saída, cache lido e cache gravado, somando os subagentes |
| Sessão e horário | título da sessão do Claude Code e data/hora do envio |

## Requisitos

- Claude Code 2.1.290 ou mais recente (terminal ou app desktop). Veja a versão com `claude --version`.
- Nada mais: o dashboard já vem compilado num HTML único, sem dependências.

## Instalação

### Pelo GitHub (recomendado para o time)

No prompt do Claude Code, no terminal:

```
/plugin install agitrace --marketplace thomhenriq/agitrace
```

O Claude Code pergunta se pode adicionar o marketplace: responda `y`, escolha o escopo **user** (vale para todos os seus projetos) e pronto. O AgiTrace já começa a registrar na mesma sessão.

Pelo shell, o mesmo comando é:

```bash
claude plugin install agitrace --marketplace thomhenriq/agitrace
```

No **app desktop**, onde `/plugin` não roda: clique em **+** ao lado da caixa de prompt, depois **Plugins**, **Add marketplace** com `thomhenriq/agitrace`, e então **Add plugin** no AgiTrace.

O repositório é público: não precisa de conta no GitHub nem do `gh`, só do Claude Code e do `git`.

### A partir de uma pasta local

Útil para testar ou para quem recebeu a pasta do projeto:

```bash
claude plugin install agitrace --marketplace ~/caminho/para/agitrace
```

Instalado assim, o Claude Code lê o AgiTrace direto da pasta. Depois de editar algum arquivo, rode `/reload-plugins` numa sessão para carregar a mudança.

## Como usar

1. **Abra o Claude Code no projeto do programa** e trabalhe normalmente. Cada prompt é gravado em `.agitrace/registro.jsonl`.
2. **Faça commit do `.agitrace/registro.jsonl`** junto com o código. Assim o registro de todo o time fica no mesmo lugar, e nada se perde se você trocar de computador.
3. **Na entrega, gere o relatório**: rode `/agitrace-relatorio` ou use o botão **Exportar relatório** no dashboard.

### A faixa acima do prompt

Enquanto você trabalha, uma linha acima do prompt mostra o estado atual:

```
● Opus 5.5 · high · Plan   183,6k tokens   último 12k   12 prompts   86% cache   projeto 1,2M        Board  Detalhes
```

À esquerda, o modelo, o effort e o modo do último prompt (a bolinha tem a cor do modo). No meio, os KPIs da sessão. À direita, **Board** abre o dashboard no navegador na hora, e **Detalhes** abre as colunas: tokens (com barrinhas dos últimos prompts), prompts e média por prompt, tamanho médio do prompt, cache e o total do projeto. Clicar no modelo também alterna entre a linha compacta e as colunas.

### Comandos

| Comando | O que faz |
| --- | --- |
| `/agitrace` | Abre um painel ao lado do chat com os totais e os prompts desta sessão |
| `/agitrace-dashboard` | Abre o dashboard (`~/.config/agitrace/dashboard.html`) no navegador |
| `/agitrace-relatorio` | Gera `RELATORIO-AGITRACE.md` na raiz do projeto |

### O dashboard

`/agitrace-dashboard`, ou o botão **Board** da faixa, abre uma página com tudo à vista, sem abas:

- **Barra lateral:** todos os projetos em que o AgiTrace já registrou algo (cada pasta é um projeto) e, dentro de cada um, as sessões. Clique num projeto ou numa sessão para ver só aquilo.
- **Resumo:** consumo total numa frase, o palco com o Clawd de cada modelo (Fable, Opus, Sonnet e Haiku, do mais capaz ao mais ágil, cada um com seu figurino e tamanho), média por prompt, tamanho médio dos prompts, aproveitamento de cache e subagentes.
- **Gráficos:** mapa de atividade por dia (estilo GitHub), consumo diário por tipo de token, o elenco de modelos, e prompts por modo, effort e horário.
- **Prompts na íntegra:** cada prompt com modelo, effort, modo, tokens, palavras e um botão de copiar. Tem busca e ordenação por data, tokens ou tamanho.

No topo dá para filtrar por período (tudo, 7 dias, 30 dias). Para ver a página sem instalar nada, abra o `exemplo.html` deste repositório, que usa dados fictícios.

O dashboard é um arquivo só, `~/.config/agitrace/dashboard.html`, com todos os seus projetos. Ele é refeito a cada prompt, então o Board só abre o arquivo. Dá para mandar esse arquivo para alguém e ele abre offline.

### Exportar o relatório

O botão **Exportar relatório**, no topo do dashboard, baixa:

- **Card de análise (.png):** uma imagem 1200×630, no formato de og:image, com o nome do projeto, o modelo mais usado (e o Clawd dele), o total de tokens, as sessões e os prompts. Pronta para postar ou mandar no chat do programa.
- **Relatório (.md):** o documento formal, com cabeçalho do programa, resumo, consumo de tokens, modelos, effort e modos usados, lista de sessões e todos os prompts na íntegra, mais uma seção de metodologia explicando como os dados foram coletados.
- **Planilha (.csv):** uma linha por prompt, com separador `;`, pronta para abrir no Excel ou no Google Sheets.

A exportação respeita os filtros: se você escolheu um projeto, uma sessão ou os últimos 7 dias, só isso vai para o arquivo.

## Bom saber

- **Os prompts ficam salvos em texto puro** no `.agitrace/registro.jsonl`. Não cole senhas, tokens ou dados de clientes no prompt: eles iriam para o registro e para o relatório.
- **Comandos com barra** (`/agitrace`, `/clear`...) também são registrados, mas o dashboard os esconde por padrão. A caixa "Mostrar comandos /" na aba Prompts traz de volta.
- **Effort aparece como "—"** quando o modelo usado não aceita effort.
- **Subagentes:** os tokens que eles gastam são somados ao prompt que os disparou e aparecem também separados no relatório.
- **Só registra o que passa pelo Claude Code** com o AgiTrace instalado. Prompts feitos no claude.ai ou em outras ferramentas ficam de fora.

## Desenvolvimento

```
.claude-plugin/     manifesto do plugin e do marketplace
hooks/register.tsx  captura dos prompts, faixa, painel e comandos
hooks/relatorio.ts  gerador do relatório em Markdown
hooks/dashboard.ts  injeta os registros no template do dashboard
assets/             template compilado do dashboard (HTML único)
dashboard/          fonte do dashboard: React, Tailwind e evilcharts
tests/              testes do mod
types/              tipos do registro e do estado do mod
```

Validar e testar o mod:

```bash
claude plugin validate .
```

```bash
claude plugin test .
```

Alterar o dashboard:

```bash
cd dashboard && bun install && bun run dev
```

O `bun run dev` abre o dashboard com dados de exemplo (`dashboard/src/sample.ts`). Depois de editar, compile e copie o resultado para o template:

```bash
cd dashboard && bunx vite build && cp dist/index.html ../assets/dashboard.html
```
