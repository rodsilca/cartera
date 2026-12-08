# Stack e arquitetura

## Lançamentos e observações da carteira em 06/11/2026

A extensão mantém o monorepo, o recurso portfolio na API e os motores decimais existentes. A web acrescenta `/lancamentos`, modal de lançamentos e gráficos SVG sem nova dependência. A carteira continua materializada em `positions`; seu saldo passa a ser derivado do saldo inicial e dos lançamentos do ativo. Esta seção registra a arquitetura da extensão aprovada; evidências de execução ficam em [08-implementacao.md](08-implementacao.md).

| Persistência | Responsabilidade |
| --- | --- |
| `opening_balances` | Saldo inicial por ativo, com data, quantidade e preço médio; a migração copia posições anteriores e usa o dia local em America/Manaus, sem criar operações fictícias |
| `portfolio_entries` | Identificador, ativo, compra/venda, data, quantidade, preço, custos, saldo anterior de resgate privado quando aplicável e sequência serial estável para ordenar operações do mesmo dia |
| `portfolio_observations` | Última observação por dia local, carteira valorizada com proveniência e datas das fontes e horário da captura |
| `positions` | Saldo materializado atual, recalculado a partir do início; uma posição zerada deixa de aparecer entre posições abertas, preservando seu histórico |

As mutações e a captura usam o mesmo advisory lock de transação no PostgreSQL. Alterar saldo inicial, criar/editar/excluir lançamento e materializar a posição são operações atômicas: ordenar por data e sequência estável, reproduzir o histórico completo e rejeitar saldo negativo ou lançamento anterior ao saldo inicial. Editar um lançamento conserva sua sequência no mesmo dia e seu ativo. Falhas de validação revertem a mutação; não deixar o livro e `positions` divergirem. Cálculos continuam usando Decimal.js e decimais em strings no transporte/JSON, com NUMERIC no banco.

Compras incorporam custos ao custo ponderado; vendas retiram custo proporcional e não alteram o preço médio remanescente. Em renda fixa privada, a representação interna do capital não transforma o investimento em cotas: aportes e resgates são valores em reais. Um resgate baixa `custo anterior × valor resgatado / saldo anterior informado`; a movimentação invalida o saldo manual corrente até sua atualização explícita.

| HTTP | Uso |
| --- | --- |
| `GET /api/portfolio/history` | Lançamentos, saldos iniciais, cadastros associados e observações locais; filtros e agregações da apresentação usam esses dados |
| `POST /api/portfolio/entries` | Criar lançamento e recalcular a posição |
| `PUT /api/portfolio/entries` | Corrigir lançamento identificado, revalidando a sequência inteira |
| `DELETE /api/portfolio/entries?id=...` | Excluir lançamento e recalcular, recusando falta de saldo em operação posterior |
| `PUT /api/portfolio` | Preservar o fluxo de correção do saldo inicial e atualização de saldo manual, com revalidação dos lançamentos |
| `DELETE /api/portfolio?ticker=...` | Remover posição sem lançamentos; recusar remoção direta de uma posição com operações registradas |

Capturar o patrimônio ao ler/atualizar a carteira durante o uso local, preservando a data real de preço/saldo e a distinção entre horário da fonte e da captura. Uma nova captura no mesmo dia substitui somente a observação daquele dia; correções retroativas não reescrevem dias anteriores. O gráfico mensal usa a última observação de cada mês e deixa lacunas sem dados. Não há backfill, interpolação, coletor em execução com a aplicação fechada, serviço de agendamento ou histórico Pro.

## Carteira com múltiplos tipos em 06/11/2026

`portfolio_assets` armazena somente ativos cadastrados na carteira: identificador, tipo, nome, vencimento opcional, última cotação, tentativa e pendências. A posição referencia esse cadastro, independente de `securities`, que continua exclusivo do fluxo de ações/valuation. A migração 0002 registra as posições antigas como ações e preserva quantidades, preços e snapshots. Quantidade passa a NUMERIC(38,8); a API exige inteiros para ações/FIIs/ETFs, até duas casas no Tesouro e uma unidade interna para o saldo total manual.

`GET /api/portfolio/assets?type=...&q=...` consulta catálogos sem persistir resultados de busca. A classificação de FII/ETF vem de `assetType/subType` da brapi, sem inferir pelo sufixo 11. O serviço de carteira coordena provedores e persistência. Ações reutilizam o workspace existente; FIIs/ETFs usam apenas cotação brapi; Tesouro usa o endpoint gratuito Bolsai `/tesouro`. Não coletar fundamentos CVM para fundos ou títulos. O motor decimal de carteira calcula subtotais e total geral; o motor de valuation permanece intacto.

Tentativas de cotação de FIIs/ETFs têm cache de 30 minutos; lista e preços diários de Tesouro, seis horas, com reaproveitamento de chamadas em andamento. Falhas preservam o último preço e sua data. Sem PU de resgate na resposta atual, a posição fica pendente. Preços do Tesouro com mais de quatro dias são marcados antigos, sem promessa de calendário de pregão. Saldos manuais mostram sua própria data e nunca são atualizados pela coleta. Catálogo completo permanece apenas em memória quando necessário ao endpoint do Tesouro.

Atualização em 03/11/2026: arquivos CVM agora são temporários em `.cache/cvm-tmp` da raiz, lidos sequencialmente e removidos após uso; `.cache/cvm` deixou de ser utilizado. Observações das empresas consultadas ficam no PostgreSQL. A coleta roda no processo da API, com execução registrada no banco e acompanhamento HTTP pela interface. Não foram adicionados containers ou serviços de filas.

## Organização vigente: monorepo em 02/11/2026

O usuário aprovou aplicações separadas `apps/web` e `apps/api`, pacotes compartilhados e infraestrutura própria. Esta seção substitui a organização física anterior; as demais decisões de produto e cálculo continuam válidas.

- `apps/web`: Next.js, componentes e estado de interface. As rotas `/api` apenas encaminham HTTP para a API local, sem importar persistência ou regras de servidor.
- `apps/api`: processo Node.js independente, com servidor HTTP nativo, sem dependência de Next.js. `src/resources` organiza os recursos por router, controller, service, repository, schemas e testes próximos do código, sem camadas vazias. `src/router/index.ts` monta o conjunto em `v1.router.ts` sob `/api`, preservando os URLs existentes; não foi adicionado `/v1` ao contrato HTTP. Middlewares, configuração e banco têm diretórios próprios.
- `packages/valuation`: cálculo decimal e resolução das entradas, usados na web e na API. Sem React, Next.js, rede ou banco.
- `packages/contracts`: entradas, resultados, snapshots, dados de mercado, carteira e catálogo compartilhados. Não importa o motor de cálculo nem o esquema Drizzle.
- `infra/docker`: Compose do PostgreSQL. O Compose da raiz inclui essa configuração, mantendo o nome do projeto e o volume existente.

Dependências: web e API usam contracts e valuation; valuation usa contracts; contracts é independente. O frontend acessa a API por HTTP. Entradas públicas dos pacotes são declaradas em `exports`, com JavaScript e declarações compiladas por TypeScript. npm workspaces mantém um único lockfile e versões diretas fixadas. Não foram adicionados Turborepo, Nx, Prisma, autenticação, filas ou serviços externos.

Controllers tratam HTTP; serviços coordenam as operações; repositórios concentram persistência. A importação de mercado mantém sua coordenação existente e o registro de execução no serviço; não foi feita uma reescrita geral das regras. O recurso valuation permanece no pacote puro porque não havia endpoint independente que justificasse uma camada HTTP vazia.

Web e API escutam somente em loopback, nas portas padrão 3000 e 3001. Next.js encaminha o host original em `X-Forwarded-Host`, substituindo qualquer valor recebido do navegador; a API valida o Origin local contra esse host nas mutações. Esse encaminhamento foi definido para os dois processos locais, não para exposição pública. Somente PostgreSQL roda em Docker.

O `.env` da raiz é preservado. A API carrega esse arquivo mesmo quando iniciada a partir de seu workspace. O cache CVM permanece em `.cache/cvm` da raiz, independentemente do diretório de execução. Migrações e importadores são executados pelos comandos da raiz. O runner inicia e encerra os processos filhos no Windows; em desenvolvimento, acompanha também a compilação dos pacotes.

`scripts/check-boundaries.mjs`, chamado por typecheck, rejeita imports de produção por caminho relativo entre workspaces, dependências de infraestrutura nos pacotes compartilhados e dependências internas de contracts. Não é uma análise semântica completa de arquitetura. As verificações executadas estão em `08-implementacao.md`.

Este documento preserva o planejamento aprovado. A implementação posterior, as versões fixadas e as verificações atuais estão em [08-implementacao.md](08-implementacao.md).

## Tecnologias aprovadas

| Parte | Decisão |
| --- | --- |
| Aplicação | Next.js com TypeScript |
| Interface | Tailwind CSS e shadcn/ui |
| Banco | PostgreSQL |
| Infraestrutura do banco | Docker Compose, com volume nomeado persistente |
| Acesso e migrações | Drizzle; integração proposta com o driver `pg` |
| Importação e consultas externas | Node.js no backend da aplicação |
| Ambiente inicial | Windows; aplicação fora do Docker |

SQLite foi uma proposta inicial e foi substituído pelo usuário. Somente o banco fica no Docker, por enquanto. Não adicionar containers para a aplicação ou um segundo serviço Python por conveniência.

## Organização recomendada, ainda não implementada

Usar Next.js App Router e runtime Node.js para operações de servidor. Manter no servidor o acesso ao PostgreSQL, credenciais de APIs, downloads e leitura de CSV/ZIP. O navegador recebe dados preparados para exibição e interage com as operações da aplicação.

Separar responsabilidades de interface, cálculo de valuation, persistência e provedores de dados. O cálculo deve poder ser validado sem banco ou rede. As fontes devem poder ser substituídas sem mudar a fórmula ou os componentes de tela.

Separar dados de trabalho atualizáveis dos dados congelados em análises salvas. Uma análise deve continuar reproduzível mesmo quando o provedor alterar o histórico.

## Domínios de persistência recomendados

Estes são conceitos necessários, não nomes de tabelas ou um esquema já aprovado:

- Empresas, identificadores oficiais e tickers/classes associados.
- Cotações com horário do preço, horário da coleta e provedor.
- Observações financeiras anuais com critério, unidade, fonte e versão.
- Quantidade de ações, tesouraria e data de referência.
- Payout e ROE publicados, suas definições e eventuais valores manuais.
- Análises salvas com identificação da ação, dados utilizados, premissas e versão do modelo.
- Posições da carteira com quantidade e preço médio.
- Histórico de importações e revisões suficiente para rastrear a origem dos dados.

Não armazenar apenas os resultados arredondados da interface. Preservar precisão suficiente para reproduzir o cálculo. O comportamento de `NUMERIC` no driver deve ser tratado explicitamente, sem conversão indiscriminada para ponto flutuante.

## Execução e Docker

- Publicar o banco somente para uso local.
- Usar volume nomeado para persistir os dados além da vida do container.
- Definir uma versão principal explícita do PostgreSQL; não depender de `latest`.
- Escolher o caminho do volume conforme a versão da imagem. Na imagem oficial, PostgreSQL 18+ usa a montagem em `/var/lib/postgresql`, com subdiretório versionado para os dados; versões anteriores normalmente usam `/var/lib/postgresql/data`. Confirmar na documentação ao implementar.
- Incluir verificação de prontidão do banco e procedimento documentado de migrações.
- Não remover o volume para corrigir erros nem recriar o banco apagando dados sem autorização.
- Manter credenciais fora do repositório; fornecer exemplo de configuração sem segredos quando existir implementação.
- Atualizações externas dependem da aplicação/processo local em execução. Agendamento externo não está incluído nesta etapa.

No desenvolvimento, a aplicação roda no Windows e o PostgreSQL no Docker. Um atalho de abertura foi proposto como conveniência, mas seu mecanismo ainda não foi definido ou testado.

## Dependências e decisões técnicas abertas

Ainda não foram fixadas versões de Node.js, Next.js, React, Drizzle, PostgreSQL ou demais pacotes. O agente implementador deverá escolher versões estáveis compatíveis, fixá-las e registrar a decisão. Não copiar exemplos de versões RC sem justificativa.

Também faltam escolher bibliotecas de CSV/ZIP, estratégia de precisão decimal, gerenciador de pacotes e organização física do projeto. São decisões de implementação, não razões para reabrir a entrevista de produto. Registrar as escolhas e seus limites.

Uma tabela HTML/shadcn é suficiente como ponto de partida. TanStack Table, Recharts, bibliotecas de gráficos, filas externas e serviços adicionais não fazem parte da stack aprovada.

## Verificação anterior do ambiente

Na investigação desta conversa, Docker CLI 29.8.0 e Compose v5.5.1 estavam instalados. A conexão ao engine falhou porque o pipe `dockerDesktopLinuxEngine` não estava acessível. Isso não prova a causa nem representa o estado atual da máquina.

Nenhum container foi iniciado, nenhuma migração foi executada e nenhuma compatibilidade de build foi testada. Verificar novamente quando houver autorização para implementar.

## Documentação oficial consultada

- [Next.js: runtimes](https://nextjs.org/docs/app/api-reference/edge).
- [shadcn/ui com Next.js](https://ui.shadcn.com/docs/installation/next).
- [Drizzle com PostgreSQL](https://orm.drizzle.team/docs/get-started-postgresql).
- [Volumes do Docker Compose](https://docs.docker.com/reference/compose-file/volumes).
- [Imagem oficial PostgreSQL](https://hub.docker.com/_/postgres).
