# Primeira iteração

## Lançamentos e gráficos em 06/11/2026

Implementação autorizada após a entrevista grill-me e a confirmação da separação das páginas. Esta seção substitui as limitações anteriores de ausência de operações e gráficos apenas no escopo aprovado.

- Carteira: preservado Adicionar posição, abrindo o modal Adicionar lançamento com Compra/Venda, tipo, ativo, data, quantidade, preço unitário, custos opcionais e total. Compras repetidas são permitidas. As ações das posições oferecem venda e correção de saldo inicial/manual. Três cards mostram patrimônio/custo, melhor e pior posição e contagem de lucro/prejuízo/neutras/pendentes. Gráficos de evolução e distribuição possuem filtros independentes. Não há card de oportunidades.
- Lançamentos em `/lancamentos`: consolidação de compras/aportes e vendas/resgates, mensal/anual, período e tipo; histórico com busca, período, tipo e operação; edição/exclusão com confirmação. Períodos: 3, 6 e 12 meses, 2 anos e todo o histórico. Sem intervalo personalizado. Saldos iniciais aparecem separadamente.
- Livro decimal em `ledger.model.ts`: compra inclui custos no preço médio; venda parcial preserva o custo médio restante; venda total retira a posição sem apagar operações. Operações no mesmo dia seguem sequência de registro. Alterações revalidam toda a cronologia em transação, sob advisory lock, e são revertidas quando alguma venda ficaria sem saldo. Correção do saldo inicial exige ajustar sua data antes de registrar operações anteriores a ela.
- Renda fixa privada registra valores em reais. Resgate baixa custo proporcionalmente ao saldo anterior informado; custos reduzem o valor líquido recebido. Movimentações deixam o saldo atual pendente até atualização manual, sem estimar rendimento. Para investimento cadastrado por lançamento, a correção usa saldo inicial zero para não duplicar o aporte.
- Migrações 0003–0005 acrescentam saldos iniciais, operações com sequência estável e observações de patrimônio. As posições permanecem materializadas. A migração copia as posições anteriores para saldo inicial datado no dia local em Manaus, sem inventar compras. Snapshots de valuation não foram alterados.
- Abrir/atualizar a carteira captura a última observação do dia em America/Manaus, com valores, fontes e datas das cotações/saldos. A evolução usa a última observação de cada mês; períodos sem observação ficam sem dados. Correções retroativas atualizam a posição e o dia corrente, preservando observações de dias anteriores. Não há backfill de preços nem coleta com o aplicativo fechado.
- SVGs sem nova dependência de gráficos, com detalhes por foco/mouse e alternativa tabular. Tabelas e gráficos largos possuem rolagem horizontal em telas estreitas. Tokens e fonte locais preservados.

### Verificações desta entrega

- Tipos e fronteiras passaram. `npm test`: 115 testes em 17 arquivos passaram, incluindo dez casos novos do livro. A primeira execução no sandbox falhou por EPERM em temporários; execuções fora dele passaram. Cobertos custos, ordem no mesmo dia, frações do Tesouro, vendas parciais/totais, correções cronológicas inválidas, datas, valores e resgate proporcional.
- `npm run db:check` passou em banco descartável: migração de dados antigos e repetida, snapshots de análises preservados, categorias existentes, livro, rollback de alterações inválidas, custo proporcional e substituição da observação do mesmo dia. Conexão inicial no sandbox foi bloqueada por EACCES; execução fora dele passou.
- Cinco testes Chrome passaram na execução final: navegação carteira/valuation, compras repetidas e venda total, categorias e saldo manual, validação e recuperação de busca, página separada com edição/exclusão e filtros. Verificados os totais reais das fixtures no banco descartável, filtros de período/tipo/operação/busca, agrupamento anual e rolagem até as ações mobile. Capturas em `.impeccable/review/ledger-*` usam somente fixtures. Rodadas anteriores identificaram seletores antigos, o novo fallback local da busca e uma indisponibilidade transitória da API durante recompilação concorrente; a execução final foi isolada de outros builds. Uma asserção mobile também foi ajustada para posicionar a tabela verticalmente antes de verificar a ação no viewport.
- A revisão independente inicial pediu rolagem horizontal das tabelas. A rodada de confirmação inspecionou sete capturas atualizadas e marcou como resolvidos os cinco achados anteriores: acesso mobile às ações, limpeza do erro de exclusão, explicação de custos, rótulos dos gráficos e rodapé do modal. Disposição `ship` restrita a esses achados, sem alegar auditoria completa. Contexto/detector Impeccable e comp-diff não executaram por ausência do engine no cache permitido; documentação, código e capturas foram usados diretamente. A revisão documental preservou o sistema vigente e conferiu os três hashes das referências originais.
- API compilada e web compilada com webpack. O build final no sandbox falhou por EPERM ao criar diretório de geração do Next.js; repetição fora dele passou. `node scripts/check-runtime.mjs start` passou em 3200/3201, incluindo `/lancamentos`, páginas existentes, proxy e validação HTTP; processos temporários encerrados. O build padrão Turbopack e a execução em modo dev não foram repetidos nesta entrega.
- Migrações aplicadas no banco de uso. SHA-256 do conteúdo de `positions` e `analyses` antes/depois confirmou cinco posições e três análises idênticas. Quantidades/preços dos cinco saldos iniciais coincidem com as posições; zero operações fictícias inseridas. Fixtures ficaram exclusivamente em bancos descartáveis.
- Arquivos alterados formatados. `npm run format:check` continua apontando somente o aviso preexistente em `apps/api/src/resources/market-data/providers/ibovespa.test.ts`, fora do escopo. Pasta sem metadados Git acessíveis; não foi possível produzir status/diff Git. Sem commit, push ou rebase.

### Limites explícitos

A suíte completa de navegador e testes de reinício/corte de energia não foram executados. Não houve nova certificação da cobertura dos provedores; houve HTTP 429 do Ibovespa em uma rodada, sem quebrar os fluxos verificados. Não há eventos societários, importação de extratos, tributação, proventos, lucro realizado, TWR ou rentabilidade total. O histórico patrimonial começa com observações locais e cresce durante o uso; lançamentos retroativos não recriam cotações antigas. Saldos manuais e suas datas continuam dependentes do usuário.


## Carteira com cinco tipos em 06/11/2026

Pedido do usuário: adicionar outros tipos de ativo de maneira básica com identificação e preço de API, separados em seções. O usuário escolheu também cadastro manual de renda fixa privada. Implementados:

- Seções de Ações, FIIs, ETFs, Tesouro Direto e Renda fixa privada, com contagem, subtotais e resumo geral. Tabelas preservam o tema existente e possuem rolagem horizontal contida. Valuation permanece disponível somente para ações.
- Cadastro com seleção de tipo e busca de ticker/título pela API; quantidade e preço médio continuam manuais. Edição e remoção funcionam para cada tipo. Renda fixa privada usa nome, valor aplicado, saldo datado opcional e vencimento opcional; sem saldo, não apresenta valor atual nem total completo. Não há cálculo automático de rendimento desses contratos.
- Ações reutilizam dados e cotação existentes; FIIs/ETFs têm classificação explícita da brapi e apenas cotação básica. Não inferir tipo pelo final 11. Tesouro usa o `slug` e o vencimento da Bolsai, quantidade fracionária de até duas casas e PU diário de resgate. Preço sem horário conserva somente a data. Não substituir PU ausente pelo preço de compra.
- Registro `portfolio_assets` independente do cadastro CVM. Migração 0002 inclui as posições anteriores como ações antes de trocar a chave estrangeira. Quantidade NUMERIC(38,8), validações específicas na API e preservação de snapshots. Resultados de busca não são persistidos em massa. Atualização de preços não altera saldo manual.
- Cache de tentativa de 30 minutos em FIIs/ETFs e seis horas no Tesouro, com reaproveitamento de consultas concorrentes. Falhas conservam o preço e a data anteriores e registram pendência; PU ausente na resposta atual permanece pendente. Tesouro com preço de mais de quatro dias é marcado antigo, sem calendário de pregão.

### Verificações desta entrega

- `npm run typecheck`: tipos e fronteiras passaram.
- `npm test`: 105 testes passaram em 16 arquivos. Incluem quantidades fracionárias, moeda inválida, ausência de saldo, classificação FII/ETF, PU de resgate, falha preservando cotação e cache de lista sem persistir catálogo. A primeira tentativa no sandbox falhou por EPERM nos temporários do Vitest; execução fora dele passou.
- `npm run db:check`: banco descartável iniciou com as migrações antigas, posição e análises; migração nova e repetida preservaram os dados. CRUD por tipo, decimais, saldo manual ausente, conflito de categoria e subtotais passaram. A primeira conexão no sandbox foi bloqueada por EACCES; execução fora dele passou.
- Três testes Chrome passaram: fluxo existente de ação; carteira com FIIs/ETFs/Tesouro/renda fixa manual, edição, reabertura e remoção; validação de frações/tipo e recuperação de busca com erro. A primeira rodada encontrou rótulos acessíveis inconsistentes nos selects; rótulos foram corrigidos e os três fluxos passaram. As capturas `.impeccable/review/desktop.png` e `mobile.png` usam fixtures explícitas em banco descartável. Inspeção visual e verificação de largura da página em 1440 e 390 px passaram. Revisão independente da extensão retornou `ship`, sem achados materiais; a revisão documental confirmou o padrão vigente sem criar novas regras visuais. O carregador/detector da skill Impeccable não executou por ausência do engine e falta de permissão de escrita no cache; a revisão usou documentação e código existentes.
- API compilada e web compilada com webpack. `node scripts/check-runtime.mjs start` verificou produção em 3200/3201: páginas, proxy, API e rejeição HTTP; processos temporários encerrados. O build padrão com Turbopack não foi repetido.
- `npm run format:check` permanece com um aviso preexistente em `apps/api/src/resources/market-data/providers/ibovespa.test.ts`, não alterado nesta entrega. Os arquivos desta mudança foram formatados; SQL mantém os delimitadores requeridos pelo Drizzle.
- Consultas reais autenticadas confirmaram busca/classificação e cotação de HGLG11 e BOVA11 pelos novos adaptadores. Tesouro validou 58 títulos e 58 PUs de resgate com referência de 05/11/2026. A verificação real detectou um redirecionamento do endpoint sem barra final; foi usada a URL canônica `/tesouro/`, mantendo `redirect: error`, e a consulta passou. Nenhum desses testes cadastrou posições reais de exemplo.
- Migração aplicada ao banco local de uso. Comparação por SHA-256 do conteúdo normalizado antes/depois confirmou as duas posições e três análises existentes idênticas. Não foram adicionadas fixtures ao banco de uso.

### Limites

Não foi executada a suíte completa de navegador; os três fluxos ligados à carteira foram executados. A inspeção não certifica toda a acessibilidade, cobertura integral de ativos, eventos societários ou calendários. Dados do Tesouro são diários; preço de resgate não é saldo líquido de impostos/taxas. Saldos de renda fixa privada dependem de atualização manual. Não foram adicionados proventos, tributação, extratos, operações históricas ou modelos de valuation. A pasta continua sem metadados Git acessíveis; não há diff/status Git verificável. Sem commit, push ou rebase.

## Selo de lucro projetado manual em 05/11/2026

Adicionado o selo “Manual” nas células com `snapshot.projections[index].profit` informado, incluindo retratos salvos. A ajuda abre por hover, foco ou clique e explica que a taxa não modifica aquele lucro literal. Em cenários editáveis, “Usar fórmula” limpa somente o lucro manual pelo callback existente, preservando crescimento e demais entradas. O número mantém sua apresentação; não foi adicionada coluna. Nenhuma fórmula financeira ou estrutura de persistência foi alterada.

Verificação: tipos e fronteiras passaram; formatação dos dois arquivos de interface passou; 92 testes unitários/HTTP existentes passaram. A primeira tentativa da suíte falhou antes de executar testes por EPERM em temporários do Vitest no sandbox; a repetição fora dele passou. Não foram executados build, testes de navegador ou nova inspeção visual nesta alteração. O navegador estava indisponível para inspeção na crítica anterior; interação do popover e layout do selo ainda precisam de conferência visual. Nenhum commit, push ou rebase.

## Integração Bolsai, CVM temporária e ações líquidas em 03/11/2026

O usuário aprovou o plano de 09-plano-integracao-bolsai-cvm.md com “pode começar”. Implementados:

- brapi continua na busca por ticker e nas cotações; Bolsai usa a chave local somente no servidor para resolver CNPJ/código CVM e fornecer ROE/payout calculados para o exercício-base. Nenhum endpoint Pro é obrigatório. Indicadores permanecem editáveis; não há média automática.
- CNPJ e código CVM de cadastros parciais passam a ser persistidos corretamente. Ações ON/PN compartilham fundamentos já importados da empresa; cotações permanecem por ticker.
- DFP fornece lucro anual consolidado total com escala e versões identificadas. O perfil WEG foi validado e emissores novos podem usar uma rubrica consolidada total reconhecida, sem aplicar automaticamente contas bancárias. Estruturas não reconhecidas continuam pendentes.
- FRE fornece capital integralizado e tesouraria da própria companhia no mesmo documento, conferindo total ON + PN. Tesouraria de acionistas relacionados e free float são excluídos da seleção. A data exibida no FRE é a publicação do documento; não é a data de cada operação. O recebimento é validado mesmo quando a referência anual do FRE termina no futuro.
- Novas análises usam `shareBasis: net`, observação/ajuste `net` e `spreadsheet-3y-net-v2`. Quantidade líquida é usada nos dois quadros e nos valores por ação; não há dupla subtração. O modo antigo sem essa marca mantém o resultado anterior. Lucro e crescimento independentes, três projeções e desconto fixo de 10% do terminal da planilha permanecem.
- O campo de ações permite entrada líquida e revisão de fonte/data. Reabrir ou duplicar snapshots antigos preserva dados e fórmula, inclusive se a identidade antes pendente tiver sido completada posteriormente.
- A tela lê dados locais e acompanha a coleta em segundo plano por HTTP. A troca de ticker cancela o acompanhamento; respostas antigas são ignoradas. Atualizações preservam ajustes manuais.
- Os fundamentos no banco têm validade de 24 horas; as tentativas de cotação, 30 minutos. Falhas preservam dados anteriores. Registros antigos sem o novo campo de tentativa de cotação usam a data de coleta existente. HTTP 429 da Bolsai suspende novas consultas até a virada UTC; 401/403, por cinco minutos. O saldo informado pelo provedor é registrado no encerramento da importação.
- Coletas são registradas em import_runs; a inicialização marca execuções anteriores ainda abertas como interrompidas. Não há novo serviço de filas nem container. Importações CVM são serializadas por processo; consultas da mesma empresa em execução reaproveitam a mesma coleta.
- ZIPs DFP/FRE são baixados um por vez por processo em `.cache/cvm-tmp`, lidos por streaming e removidos em finally após fechar a leitura. A transferência é interrompida acima de 100 MiB por arquivo. Diretórios de processos encerrados são limpos na preparação da próxima coleta, preservando diretórios de processos ativos e nomes alheios.

Os seis arquivos antigos em `.cache/cvm` foram removidos com verificação do caminho absoluto e ausência de API nas portas verificadas. Espaço liberado: 66.743.257 bytes. O banco de uso, credenciais, referências e análises não foram apagados. Novos campos ficam nos JSONs existentes; não foi necessária alteração física do esquema SQL.

### Verificação com dados reais

Executado `npx tsx apps/api/scripts/check-market-data.ts` em banco descartável, com janela explicitamente limitada a 2025–2026 e FRE 2026. Foram conferidas as credenciais locais sem imprimi-las. Asserções verificaram os lucros abaixo, capital líquido presente, ROE disponível, identidade WEG persistida, reaproveitamento local e dois snapshots com regras distintas preservados após atualização.

| Ticker | Lucro anual consolidado total 2025 | Ações excluindo tesouraria | Publicação do FRE |
| --- | ---: | ---: | --- |
| BBDC3 | R$ 23.924.636.000 | 11.175.564.781 | 21/10/2026 |
| PETR4 | R$ 110.605.000.000 | 12.888.732.761 | 11/09/2026 |
| WEGE3 | R$ 6.775.958.000 | 4.195.829.691 | 28/10/2026 |

brapi retornou cotação autenticada para as três ações com horário de mercado e coleta separados. Bolsai retornou indicadores do exercício de 2025. Os capitais foram obtidos das tabelas públicas da CVM; o Bradesco também coincide com a estrutura acionária do RI consultada nesta conversa. Não foi alegada igualdade dos indicadores Bolsai com os publicados pelo RI.

Na última execução medida, o pico amostrado de disco temporário foi 12.806.186 bytes e terminou em zero; o pico amostrado de RSS do processo de teste foi 274.096.128 bytes. O banco descartável passou de 8.320.703 para 8.509.119 bytes, incluindo observações, cotações e dois snapshots. Tempos observados de coleta por empresa ficaram na ordem de poucos segundos nessa janela e rede. Esses números não são limites garantidos nem medição da aplicação inteira. Relatório gerado em `test-results/market-data-live.json`; não contém chave.

### Verificações da aplicação

- 92 testes unitários/HTTP passaram: preservação de modelos antigos, quantidade líquida sem dupla subtração, datas/unidades, conversões Bolsai, erros 401/403/429, documento FRE e tesouraria relacionada, tarefas concorrentes, falha parcial e remoção de temporários.
- 11 testes de navegador passaram em banco descartável, incluindo atualização em segundo plano com ajustes preservados, ações líquidas, snapshots, carteira, seletor e campos ausentes. Captura `test-results/market-refresh-net-shares.png` inspecionada visualmente; dados da captura são fixtures identificadas.
- Verificação de banco passou: migrações novas/repetidas, JSON/NUMERIC, snapshots, CRUD de carteira e duplicação de análise com identidade antes pendente e depois resolvida. A primeira execução detectou uma regressão no cache de cotação antigo; a compatibilidade foi corrigida e o teste passou novamente.
- Execução conjunta de produção verificada em 3200/3201: páginas, proxy, health check e validação HTTP passaram; processos temporários encerrados. A primeira tentativa no sandbox foi bloqueada por EACCES ao PostgreSQL e passou fora dele.
- Tipos e fronteiras passaram. Formatação passou. API e web compilaram; a web foi validada com webpack. Uma repetição do build web no sandbox falhou por EPERM na criação de diretório; foi repetida fora do sandbox. O problema histórico do Turbopack não foi tratado como corrigido nem o build padrão foi novamente validado.

### Limites explícitos

A nova validação real não repetiu todo o histórico desde 2021/2010 nem cobriu todas as ações. Perfis/unidades DFP não reconciliados, como Vale/Itaú, permanecem protegidos; o adaptador FRE só fornece capital quando encontra composição completa compatível, sem garantir cobertura desses emissores nesta validação. Empresas sem rubrica anual reconhecida, capital sem tesouraria identificada ou indicadores ausentes permitem ajuste manual e mostram pendência.

A publicação mais recente encontrada não garante a inclusão de fatos posteriores. A interface identifica a referência do capital e orienta revisar eventos posteriores. Não há parser genérico de PDFs/RI, IA para balanços, calendário de pregão, histórico de preços completo, atualização com PC desligado ou suporte automático a calendários fiscais não civis.

A limpeza após falha de consumo foi testada, assim como a serialização. Não foi feito ensaio de desligamento forçado da máquina, reinício real do container, corte de rede durante uma transferência de 100 MiB ou verificação em outros sistemas operacionais nesta entrega. Esses cenários não são apresentados como testados. Importações em processos independentes podem ocupar um arquivo temporário por processo.

Não houve commit, push ou rebase. A pasta não possui metadados Git acessíveis; não foi possível produzir diff/status Git.


## Limpeza de artefatos em 02/11/2026

A pedido do usuário, os artefatos gerados em testes, builds e revisões visuais foram removidos: capturas, logs, backups visuais temporários, resultados Playwright, diretórios Next.js, saídas compiladas dos workspaces e arquivos incrementais TypeScript. Os testes-fonte, fixtures, migrações, dependências, cache de dados financeiros e referências originais foram preservados. Os hashes das três referências foram conferidos após a limpeza.

O guia completo de uso está em `docs/README.md`, e as instruções completas para agentes estão em `docs/AGENTS.md`. Os arquivos homônimos da raiz servem apenas como pontos de entrada. Os registros de testes anteriores documentam execuções realizadas; suas capturas temporárias não fazem parte da entrega permanente. O caminho histórico `output/dashboard-real.png` citado abaixo não está mais disponível.

A verificação desta limpeza é de arquivos, links Markdown e integridade das referências; os testes e builds não foram repetidos para não recriar os artefatos removidos. Para executar em produção, gere novamente os artefatos com `npm run build` antes de `npm run start`. `npm run dev` compila os pacotes necessários automaticamente.

## Reorganização em monorepo de 02/11/2026

Implementação autorizada pelo usuário após definir `apps/web`, `apps/api`, `packages` e `infra`. São quatro workspaces npm, com um lockfile. A API é um processo Node.js independente, organizado por recursos com router/controller/service/repository/schemas conforme necessário. Nenhum framework adicional de backend foi introduzido. O motor puro está em `packages/valuation`; tipos, catálogo e contratos estão em `packages/contracts`, sem dependência do banco ou do motor. A web não importa código da API. `npm run typecheck` inclui uma verificação estática dessas fronteiras.

O Next.js mantém os caminhos `/api` por um proxy para a API em loopback. A primeira execução Playwright detectou rejeição de salvamentos porque a porta da API diferia da origem do navegador. O proxy passou a encaminhar o host original, substituindo qualquer `X-Forwarded-Host` recebido; a API compara a origem local com esse host. O teste de origem externa permanece válido. A suíte inteira passou depois da correção, sem afrouxar as expectativas dos testes existentes.

Drizzle e as migrações foram movidos para `apps/api`; não houve mudança do esquema ou dos modelos financeiros. Importadores e verificações de banco ficam em `apps/api/scripts`, acionados pelos comandos da raiz. O `.env` existente é preservado, e o cache CVM mantém o caminho `.cache/cvm` da raiz. O Compose da raiz inclui `infra/docker/compose.yaml`, mantendo PostgreSQL como único container e o volume existente. O runner da raiz acompanha os pacotes e os dois processos em desenvolvimento, e inicia os artefatos compilados em produção.

Verificações executadas no Windows desta máquina:

- Antes da mudança: 65 testes existentes passaram. A primeira tentativa dentro do sandbox falhou por permissão de arquivos temporários; a repetição fora dele passou. Docker também exigiu execução fora do sandbox para acessar o pipe.
- Instalação offline a partir das dependências existentes, atualização de lockfile e vinculação dos quatro workspaces. Uma tentativa inicial no sandbox não conseguiu criar symlinks; a instalação fora dele terminou. Não foi testada uma instalação limpa em outra máquina ou com cache vazio.
- 76 testes unitários/HTTP passaram: 65 existentes e 11 novos para o servidor HTTP independente e host encaminhado, incluindo parâmetros inválidos, JSON inválido, limite de corpo, métodos e origem externa.
- Verificação de banco descartável passou após a mudança dos scripts: migrações novas e repetidas, dois cenários, reabertura exata, preservação após atualização, decimais em JSON/NUMERIC e operações de posição. Apenas o banco temporário foi removido.
- Os oito testes Playwright existentes passaram em Chrome, com web em 3100, API em 3101 e banco temporário próprio. Incluem o cenário da planilha, dois snapshots, reabertura, atualização dos dados de trabalho, projeções editadas, carteira, campos de realidade atual, validação de origem e teclado.
- Builds de contracts, valuation, API e Next.js passaram. Tipos e fronteiras passaram. Formatação foi verificada.
- Execução conjunta de produção e desenvolvimento passou nas portas 3200/3201: health check, três páginas, listagem de análises pelo proxy e rejeição de JSON inválido. Essas verificações não gravaram cenários ou posições no banco de uso; os processos temporários foram encerrados. Reexecução disponível em `npm run test:runtime`.

Os limites anteriores de fontes, capital e indicadores permanecem. Não foi repetida a reconciliação de todos os emissores, a importação histórica ampliada até 2010 nem o teste de reinício real do container nesta reorganização. Não há validação de exposição pública, outros sistemas operacionais ou outras versões de Node. Os registros anteriores abaixo preservam suas próprias datas e caminhos históricos. Não houve commit, push ou rebase.

## Atualização visual de 02/11/2026

O preset `bKsFBxgG` foi aplicado pela CLI shadcn 4.23.0: Radix Luma, componentes locais, Inter variável 5.3.0, radix-ui 1.8.1 e tw-animate-css 1.4.0, com versões diretas fixadas. A CLI não é dependência de execução. A pedido posterior do usuário, a paleta Blue/Stone foi substituída por carvão neutro e menta inspirados na brapi.dev, sem brilho verde de fundo. Layout, tipografia e cálculos foram preservados. Tokens em globals.css e estilos da interface em workspace.css. Ver a direção vigente em 05-design.md.

Verificação desta alteração de cores: build de produção e TypeScript passaram, formatação passou e oito testes Playwright passaram em banco temporário isolado. Capturas de desktop, notebook e mobile foram geradas; a captura desktop foi inspecionada visualmente. Não foram repetidos testes unitários nesta alteração restrita a CSS. A aplicação foi reiniciada em produção em http://127.0.0.1:3000 e aberta na prévia do navegador. Os registros anteriores abaixo preservam suas próprias datas, evidências e limitações.


## Atualização vigente: porte fiel da planilha

Após o pedido posterior do usuário, as novas análises usam `spreadsheet-3y-v1`, que reproduz as fórmulas lidas no Google Sheets: total informado de ações e desconto fixo de 10% no terminal. A interface contém os quatro campos da imagem em cada quadro, sem exercício-base, tesouraria, margem ou preço teto na tela principal. Preço atual, ações, lucros anuais, projeções e taxas são editáveis nas células. Observações originais são preservadas; os dados de teste continuam em banco temporário.

O bug de exclusão cruzada foi removido: lucro e crescimento digitados na mesma linha são salvos juntos. Lucro literal prevalece sobre a fórmula da célula, como na planilha; limpar o lucro reativa o cálculo pela taxa. A interface explica esse comportamento. As análises antigas usam seus snapshots e resultados originais.

Verificação desta atualização: 65 testes unitários passaram, incluindo o preço R$ 17,0694653777 e os dois campos preservados; seis testes de navegador passaram, incluindo salvamento/reabertura das edições, preço e número de ações editados nas células e histórico oficial preservado. Também foram corrigidas a mudança de texto ao receber foco e a restauração dos ajustes históricos. Os registros abaixo descrevem a implementação anterior e suas regras históricas quando divergirem desta seção.

Pedido de implementação autorizado pelo usuário em 01/11/2026. Os documentos de planejamento continuam definindo o produto; este documento registra as escolhas técnicas e as verificações efetivamente realizadas.

## Direção de design

Paleta: fundo petróleo `#0F171B`, painel ardósia `#1B232E`, campo `#222D36`, texto gelo `#F2F5F7`, azul projeção `#59BDEB` e cinza de leitura `#A5B5C4`. Positivo e negativo usam sinais, texto e cores auxiliares.

Tipografia: IBM Plex Sans distribuída localmente, escolhida pela legibilidade de tabelas e distinção dos algarismos; sem dependência de fonte remota. Escala de 12, 14, 16, 20 e 28 px, números tabulares. Texto à esquerda e números à direita.

```text
Identidade    Valuation | Carteira | Análises             Atualização
Empresa / seleção                                        Cotação
Premissas e resultado       Histórico anual de lucros
Coluna de 330 px             Três projeções e perpetuidade
Salvar análise              Proveniência e ajustes
```

A revisão do plano descartou cards repetidos de indicadores e um gráfico decorativo. A tabela financeira é o elemento principal; o azul distingue o futuro do histórico, como na referência aprovada. O preço teto tem destaque somente quando as entradas e a margem permitem interpretá-lo.

## Limites entre módulos

- `src/app`: rotas, layout e transporte HTTP; sem fórmulas financeiras.
- `src/features/valuation`: função decimal pura, validação e componentes do dashboard.
- `src/features/market-data`: contratos de dados, catálogo e adaptadores CVM/brapi, importação e revisões.
- `src/features/analyses`: snapshots imutáveis, listagem e reabertura.
- `src/features/portfolio`: posições e agregação decimal, incluindo totais incompletos.
- `src/server/db`: conexão, esquema e migrações PostgreSQL; acesso exclusivo do servidor.
- `src/components/ui`: primitivas shadcn/ui; sem regras de negócio.
- `src/lib`: utilitários compartilhados de formatação, precisão e transporte.
- `scripts`: processos Node locais; nenhuma aplicação em container.

Os módulos de domínio não dependem de componentes de interface. Provedores não decidem premissas. Rotas validam entradas antes da persistência. Decimais são strings no transporte, JSONB e NUMERIC; cálculos usam Decimal.js com 40 dígitos e arredondamento de metade para longe de zero. Não há parser global de NUMERIC para Number.

## Escolhas operacionais

Sem margem, desconto ou perpetuidade presumidos em análises novas. O histórico inicial começa em 2021, configurável por `CVM_FIRST_YEAR` até 2010. A janela e lacunas são expostas. DFPs são lidas como CSV Latin-1 em ZIP, sem extrair caminhos arbitrários. O perfil de Bradesco, Petrobras e Vale usa lucro consolidado total na conta 3.11; o perfil do Itaú usa 3.09, conferida nos arquivos reais. Nome, empresa, moeda e exercício são validados; nenhuma troca para controladora. A versão mais recente de um exercício pode aparecer como comparativo de um lote posterior. Uma importação parcial não regride observações já divulgadas para documentos mais antigos.

O catálogo inicial é explícito e delimitado; não promete todas as ações. ROE e payout não têm extrator genérico confiável: ficam pendentes até entrada anual com fonte e critério. Isso não impede o preenchimento automático de lucros e capital.

Cotação tem cache de 30 minutos; tentativa de atualização ao abrir e durante uso. Falhas preservam o último dado e sinalizam indisponibilidade. Uma cotação com mais de 60 minutos é marcada antiga, inclusive fora do pregão; não há calendário de mercado nesta iteração. DFPs usam cache de 24 horas; atualização forçada consulta novamente os lotes.

Cenários com valor estimado menor ou igual a zero mostram projeções para diagnóstico, mas não oferecem preço por ação, indicador ou preço teto utilizável. Payout acima de 100% e crescimento negativo são permitidos com aviso. Margem deve estar entre 0% e 100%, sem considerar campo vazio como zero.

## Verificação

As evidências abaixo foram produzidas no Windows, em 01/11/2026, fuso America/Manaus. Node 25.9.0 e npm 11.12.1 foram executados; o requisito declarado é Node 22+, mas outras versões não foram rodadas.

### Dependências fixadas

| Parte | Versão |
| --- | --- |
| Next.js / React | 16.4.3 / 19.3.1 |
| TypeScript / Tailwind | 7.0.2 / 4.3.3 |
| Drizzle ORM / Kit / pg | 0.45.4 / 0.31.11 / 8.23.1 |
| PostgreSQL | imagem postgres:18.6-alpine |
| Decimal.js | 10.6.0, 40 dígitos e ROUND_HALF_UP |
| CSV / ZIP | csv-parse 7.0.3 / yauzl 3.4.0 |
| UI | primitivas shadcn/ui locais, Radix Dialog 1.3.1, Slot 1.5.0 |
| Testes | Vitest 4.1.12 / Playwright 1.64.1 |

Todas as dependências diretas têm versão exata e lockfile. O esbuild transitivo da ferramenta Drizzle Kit recebeu override para 0.28.2 após o audit identificar a versão antiga; não foi aplicada a sugestão de retroceder o Drizzle. Nenhum serviço esbuild é exposto. O uso da CLI de migração com esse override foi verificado. `agentRules: false` evita que o Next.js reescreva o AGENTS.md do projeto.

### Evidências de dados reais

| Emissor | Histórico anual importado | Capital | Cotação |
| --- | --- | --- | --- |
| Bradesco | 2021–2025, incluindo reapresentação de 2022 | 2025: 10.592.012.028 emitidas, 15.000.000 em tesouraria | Sem token: pendente, com mensagem explícita |
| Petrobras | 2021–2025; lucro 2025 de R$ 110.605.000.000 | 2025: 12.888.732.761 emitidas, tesouraria zero publicada | PETR4 consultada com horário e fonte |
| Vale | 2021–2025; lucro 2025 de R$ 11.811.000.000 | Unidade bruta não reconciliada; não usada | VALE3 consultada com horário e fonte |
| Itaú | 2021–2025; lucro 2025 de R$ 45.849.000.000 na conta 3.09 | Unidade bruta não reconciliada; não usada | ITUB4 consultada com horário e fonte |

O CSV de capital do Bradesco de 2022 contém quantidades negativas de tesouraria e valores incompatíveis com a leitura automática em unidades. Esse registro é rejeitado; não se altera sinal nem escala por inferência. Os lucros desse lote continuam sendo importados e a revisão IFRS 17 de 2022 é identificada.

A validação ampliada detectou que as quantidades brutas de Vale e Itaú não podem ser interpretadas como ações unitárias com segurança. O perfil impede a importação automática do capital desses emissores, limpa o capital não reconciliado dos dados de trabalho e mostra a pendência. As observações das tentativas iniciais permanecem no histórico de importação, mas não são fonte para o denominador. Não há análise salva ou posição de teste no banco de uso. Emitidas e tesouraria dessas empresas dependem de entrada manual com fonte e unidade explícitas nesta iteração. Não foi aplicado um multiplicador presumido de mil.

ROE e payout não foram reconciliados nem automatizados. O teste numérico usa os 65% e 13,93% como fixture histórica explicitamente identificada, somente em bancos descartáveis. O produto não inclui esses valores como dados oficiais.

Fontes técnicas verificadas: [DFPs CVM](https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC/DFP/DADOS/), [conjunto DFP](https://dados.cvm.gov.br/dataset/cia_aberta-doc-dfp), [brapi e conta gratuita](https://brapi.dev/faq/api-e-gratis-mesmo), [Next.js](https://nextjs.org/docs/app/getting-started/installation), [Drizzle e PostgreSQL](https://orm.drizzle.team/docs/get-started-postgresql), [imagem PostgreSQL](https://hub.docker.com/_/postgres) e [shadcn/ui](https://ui.shadcn.com/docs/installation/manual).

### Verificações executadas

- Instalação por npm, configuração idempotente e Compose com banco saudável, bind 127.0.0.1 e volume persistente.
- Migrações Drizzle em banco novo e reaplicação sem apagar dados.
- 61 testes unitários: cenário decimal documentado, três projeções, taxa no terminal, tesouraria, indicador, margem, ROUND negativo, campos ausentes, valores não positivos, validação de unidades/períodos, perfis CVM, importação parcial e carteira incompleta.
- Banco descartável isolado: dois cenários, reabertura exata de snapshot e resultado, atualização dos dados de trabalho sem alterar o cenário anterior, strings decimais e cadastro/edição/remoção de posição.
- Reinício real do container PostgreSQL: snapshots, resultados e posição de teste persistiram. Somente o banco temporário do teste foi removido; o volume do produto foi mantido.
- Build de produção e verificação de tipos. Auditoria de dependências e formatação executadas.
- `npm run start` verificado em produção: página e API HTTP 200, lucro-base real de 2025, capital do Bradesco conferido, margem vazia e zero erros de JavaScript no Chrome. A prévia foi encerrada após a conferência; o PostgreSQL permanece disponível. Captura final local: `output/dashboard-real.png`, ignorada pelo Git.
- Revisão visual em Chrome com screenshots em 1440, 1280 e 390 px; tabela em contêiner com rolagem, sem extravasar a página. Fixtures estão identificadas nas fontes e nos nomes dos cenários das capturas.

Quatro testes Playwright passaram em banco temporário isolado: cenário numérico com dois snapshots e reabertura após atualização; cadastro/edição/remoção de carteira; rejeição de origem externa e entrada inválida; e diálogo operado por Enter, Tab e Escape, com restauração do foco. As capturas para revisão foram produzidas pelos próprios testes. Nenhuma fixture foi gravada no banco de uso.

Conferência final do banco de uso: zero análises, zero posições, quatro áreas de dados reais importados e zero bancos temporários restantes. Auditoria npm: zero vulnerabilidades reportadas. A conexão trata interrupção de clientes ociosos para permitir reconexão após reinício do PostgreSQL, sem despejar o objeto de conexão nos logs.

### Limites restantes

- Catálogo de sete tickers em quatro empresas; não há cadastro genérico validado de todos os emissores.
- Capital de Vale/Itaú e todos os indicadores ROE/payout dependem de reconciliação manual.
- Sem BRAPI_TOKEN, não se verificou cotação de Bradesco; não há credencial gratuita fornecida pelo usuário. PETR4, VALE3 e ITUB4 foram consultadas sem token. Nenhum plano pago foi exigido.
- Somente a janela 2021–2026 foi executada. A configuração permite buscar até 2010, mas essa cobertura ampliada não foi testada.
- Sem calendário de pregão, tempo real, eventos societários completos ou atualizações com o PC desligado.
- Sem atalho de abertura próprio, backup automático ou login multiusuário. Execução local por npm e Compose.
- O funcionamento em outros sistemas operacionais ou versões de Node não foi verificado. O produto foi testado na máquina Windows desta entrega.

Não houve commit, push ou rebase. Os três arquivos originais em `docs/references` foram conferidos por SHA-256 contra o manifesto preservado.
# Atualização do seletor em 03/11/2026

Correção posterior dos anos ausentes: histórico da tabela inclui todos os exercícios entre `coverage.firstYear` e `baseYear`, além dos anos importados e ajustes já registrados. Ausência é representada por observação nula, nunca zero; preenchimento e limpeza usam os ajustes históricos existentes.

Verificação dessa correção: typecheck passou; teste de navegador passou confirmando todos os anos da cobertura vazios e editáveis, preenchimento de ano anterior, cálculo após completar entradas essenciais e preservação do ano anterior ao limpar o lucro-base. Captura revisada em `test-results/valuation-inline-missing.png`. Sem repetição de build ou suíte unitária nesta correção de apresentação.

Atualização posterior: removida a renderização da seção de fontes; mantidas as informações de origem nos snapshots. Histórico sem lucro-base agora inclui uma linha com observação nula e campo editável vazio. O preenchimento usa o mesmo registro de ajuste manual das outras células; apagar a entrada ausente devolve o cenário ao estado incompleto. Taxa de desconto sem placeholder. Não houve mudança no motor ou na persistência.

Verificação dessa atualização: typecheck passou e três testes de navegador passaram em banco temporário (cenário com snapshots, entradas diretas da planilha e ticker sem fundamentos). O teste de dados ausentes confirma campos vazios, preenchimento do lucro-base na tabela, habilitação do salvamento após completar entradas essenciais e bloqueio ao apagar o lucro. Captura revisada com dados simulados: `test-results/valuation-inline-missing.png`. A suíte unitária e o build completo não foram repetidos nesta alteração de interface.

Verificações desta alteração: typecheck e fronteiras passaram; 78 testes unitários passaram; formatação passou; migração aplicada sem apagar dados. Verificação em banco descartável passou, incluindo cadastro parcial e salvamento com CNPJ/CVM nulos. No navegador, 9 de 10 testes passaram na primeira execução; o teste de estabilidade das colunas falhou com API local temporariamente indisponível. Reexecução desse teste e do seletor passou (2/2). O teste novo exercita busca, teclado, confirmação, cancelamento e ação incompleta com respostas simuladas identificadas. Captura revisada em `test-results/ticker-dropdown.png`.

Build de API passou. Build web com webpack passou (`npm run build --workspace @carteira/web -- --webpack`). O build padrão com Turbopack falhou internamente ao processar a fonte Inter, inclusive fora do sandbox; essa limitação permanece registrada. Não houve verificação de cotações autenticadas de novos emissores. Nenhum commit, push ou rebase. O diretório fornecido não contém metadados Git acessíveis, portanto não foi possível produzir diff/status Git.

Seletor customizado com busca exclusiva por ticker, consulta pública à brapi, sugestões dos workspaces locais e confirmação ao descartar edições. Cadastro de novas ações sob demanda; migração deixa o vínculo CVM do ticker opcional. Migrações novas não executam mais o seed do catálogo; cadastros antigos são preservados. A carteira também registra a ação sob demanda antes de criar posição. As sete ações antigas continuam sendo perfis contábeis conhecidos, não o limite da busca.

Novos emissores abrem com identidade oficial pendente, fundamentos ausentes e campos manuais existentes. Não há importação CVM genérica nova. A análise é salva apenas com entradas essenciais válidas e identidade igual ao cadastro local. As fórmulas permanecem iguais. A busca pública real de MGLU3 retornou HTTP 200 no formato documentado; isso não comprova cobertura de fundamentos nem cotação autenticada de todos os emissores.



## Identidade do ticker em 05/11/2026

Removido o texto “Empresa em análise” do cabeçalho do cálculo. O ticker aparece junto da logo servida por `https://icons.brapi.dev/icons/{ticker}.svg`, domínio público documentado pela brapi. Falhas da imagem usam a inicial como alternativa; não há consulta adicional de cotação nem alteração dos snapshots. A disponibilidade da imagem de cada ticker depende do provedor.


## Correção da busca e das seções vazias em 06/11/2026

A pedido do usuário, os campos separados de busca e seleção foram substituídos por um combobox único, com sugestões no próprio campo, seleção por clique ou teclado e indicação do ativo selecionado. Editar o texto remove a seleção anterior; respostas canceladas não atualizam a busca. O estado de erro não sobrepõe o botão de tentar novamente. Somente seções com posições são renderizadas; adicionar o primeiro ativo exibe a seção e remover o último a oculta. O botão geral permite cadastrar qualquer categoria. Nenhuma mudança de API, dados ou cálculo.

Verificação: tipos e fronteiras passaram; três testes Chrome passaram em banco descartável, cobrindo cadastro/edição/remoção, novas categorias pelo botão geral, ocultação após remoção, busca com falha e seleção por Enter. Capturas desktop/mobile do combobox e da carteira geradas com fixtures explícitas. A primeira tentativa dos testes encontrou um seletor que apontava para options do campo de tipo; o seletor foi restringido ao listbox. Uma tentativa posterior identificou a sobreposição no estado de erro, corrigida antes da execução final dos três testes (21 segundos). Suítes unitária e completa de navegador não foram repetidas nesta alteração de interface. Sem commit, push ou rebase.


## Toast de confirmação da carteira em 06/11/2026

A pedido do usuário, os avisos fixos de sucesso da carteira foram substituídos por toast no canto inferior direito, com duração de quatro segundos e botão de fechar. O toast usa região acessível de status e não desloca o resumo nem as posições. O temporizador é renovado por nova confirmação e cancelado ao desmontar. Erros permanecem no contexto da operação. Tipos e fronteiras passaram; o teste Chrome existente de cadastro/edição/remoção passou em banco descartável, incluindo posição fixa e desaparecimento automático do toast. Não foram repetidos build, suíte unitária ou suíte completa de navegador nesta mudança restrita à interface. Sem commit, push ou rebase.
