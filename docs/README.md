Atualização de 05/11/2026: Valuation abre a lista agrupada por ticker. A busca e o nome da ação iniciam uma análise; o histórico expansível permite reabrir cada cenário. Preço teto mostra o valor projetado por ação; upside é o indicador salvo, calculado com a cotação da análise. A cotação da lista é a disponível na API e não altera os cenários salvos.

# Carteira e valuation pessoal

Decisão mais recente de 06/11/2026: a carteira passa a registrar compras/vendas e aportes/resgates. Adicionar posição abre o modal Adicionar lançamento, com operação, tipo, ativo, data, quantidade, preço unitário, custos opcionais e total. Renda fixa privada usa valores em reais e pede o saldo anterior ao resgate para baixar proporcionalmente o capital aplicado. O saldo atual continua manual e fica pendente após movimentações até ser informado novamente.

A página Carteira reúne patrimônio total, destaques, posições no lucro, evolução observada, distribuição e as seções por tipo. Em Lançamentos (`/lancamentos`), consulte a consolidação de compras/aportes e vendas/resgates por mês ou ano; pesquise, filtre, edite ou exclua registros no histórico. Os períodos disponíveis são 3, 6 e 12 meses, 2 anos e todo o histórico, com filtro por tipo; a lista também filtra por operação e busca por ativo. Não há intervalo personalizado nem card de oportunidades.

Execute `npm run db:migrate` antes de usar a extensão. Posições anteriores são preservadas como saldos iniciais com a data local da migração, sem compras fictícias. Corrija data, quantidade e preço médio na área Saldos iniciais antes de registrar operações anteriores a essa data. Qualquer edição ou exclusão revalida a sequência inteira e é recusada se deixar uma venda sem saldo. A evolução usa somente observações capturadas durante o uso local: a última do dia substitui a captura daquele mesmo dia, dias anteriores permanecem preservados e períodos sem observação ficam sem dados. [Estado e verificações da entrega](08-implementacao.md).

Os registros anteriores abaixo preservam as decisões de cada entrega; a extensão acima substitui os limites conflitantes sobre cadastro apenas por quantidade/preço médio e ausência de operações/evolução da carteira.

Atualização de 06/11/2026: carteira com seções de Ações, FIIs, ETFs, Tesouro Direto e Renda fixa privada. No cadastro, escolha o tipo e busque o ticker ou título; informe quantidade e preço médio. Tesouro aceita frações (por exemplo, 0,25) e mostra preço unitário diário de resgate da Bolsai. Renda fixa privada permite nome, valor aplicado, saldo manual datado e vencimento opcional; saldo ausente mantém o valor atual pendente. As seções têm subtotais e o resumo geral soma os investimentos. Valuation permanece exclusivo de ações. Use `npm run db:migrate` para atualizar o esquema preservando posições e análises antigas.

Atualização de fontes e armazenamento em 03/11/2026: [plano aprovado](09-plano-integracao-bolsai-cvm.md) implementado. brapi mantém busca/cotação; Bolsai fornece identidade e ROE/payout editáveis; CVM DFP fornece lucro anual consolidado e FRE fornece capital e tesouraria do mesmo documento quando reconciliados. Configure `BOLSAI_API_KEY` no `.env` e reinicie a API. Novas análises usam ações excluindo tesouraria (`spreadsheet-3y-net-v2`); análises antigas preservam o cálculo anterior.

Os ZIPs da CVM ficam temporariamente em `.cache/cvm-tmp`, um por vez por processo, e são apagados após a leitura. Somente dados das empresas consultadas permanecem no PostgreSQL. Cache antigo removido: 66,74 MB. Os dados locais abrem antes da coleta; a tela acompanha a atualização sem bloquear a edição. A referência do capital é exibida; para FRE, corresponde à publicação do documento. Não há garantia de eventos posteriores já incorporados nem de cobertura integral. [Evidências atuais](08-implementacao.md).

Atualização de 03/11/2026: o valuation agora busca ações pelo ticker na brapi e cadastra localmente apenas as ações abertas. O seletor mostra somente o código, com sugestões locais e confirmação antes de descartar edições. Os sete tickers citados abaixo continuam sendo os perfis de importação CVM validados, sem limitar a busca. Outros emissores permitem análise manual com pendências identificadas. A migração nova preserva dados existentes e permite identidade CVM pendente.

Aplicação local em português para ações brasileiras, com o modelo aprovado de **lucros descontados por três anos e perpetuidade**, carteira básica e análises salvas. Implementação autorizada em 01/11/2026.

Monorepo npm workspaces: web em Next.js, API Node.js independente, TypeScript, Tailwind CSS, shadcn/ui, Drizzle e PostgreSQL. **Somente o banco roda em Docker Compose**; web, API e importadores rodam no Windows.

## Executar

Pré-requisitos: Node.js 22+, npm e Docker Desktop com engine Linux iniciado. Testado neste Windows com Node 25.9.0, npm 11.12.1, Docker 29.8.0 e Compose 5.5.1; outras versões de Node não foram executadas nesta entrega.

```powershell
npm install
npm run setup
docker compose up -d --wait
npm run db:migrate
npm run dev
```

Abra [a aplicação local](http://127.0.0.1:3000). `npm run dev` compila os pacotes e inicia web, API e compiladores dos pacotes em modo de acompanhamento. O comando setup cria `.env` com senha aleatória e preserva um arquivo existente. Banco na porta local 5434, volume `carteira_postgres_data`; web e API apenas em loopback. Para versão otimizada, execute `npm run build` e `npm run start`.

A API escuta em `127.0.0.1:3001`; o navegador usa `/api` pelo proxy do Next.js. `API_PORT`, `API_URL` e `WEB_PORT` podem ser configurados no `.env` para a execução conjunta; ao alterar a porta da API, ajuste também `API_URL`. Credenciais e acesso ao banco ficam na API. Para executar separadamente, compile os pacotes com `npm run build:packages` e use `npm run dev:api` e `npm run dev:web` em dois terminais. Os comandos da raiz são o ponto de entrada para migrações e importações.

Encerre web e API com Ctrl+C no terminal da execução conjunta. `docker compose stop` para o banco sem apagar o volume. Não use `down -v` para corrigir falhas.

## Dados e limites

- Catálogo inicial: BBDC3, BBDC4, PETR3, PETR4, VALE3, ITUB3 e ITUB4. Não cobre toda a bolsa.
- CVM: importação real de lucro anual consolidado total e composição do capital, com conversão de R$ mil para reais, identificação de versões e reapresentações. Não usa TTM ou anualização.
- Busca inicial desde 2021; `CVM_FIRST_YEAR` permite ampliar até 2010. Somente exercícios anuais encerrados e divulgados entram no cálculo. Lacunas não viram zero.
- brapi: cotação com horário do preço e coleta. Sem token, PETR4, VALE3 e ITUB4 estão disponíveis neste catálogo. Para Bradesco, configure `BRAPI_TOKEN` de uma conta gratuita no `.env` e reinicie a API, ou informe cotação manual com fonte. O token fica no servidor. Nenhum plano pago foi contratado.
- ROE e payout são buscados na Bolsai para a data do exercício-base; são calculados pelo provedor e editáveis. Ausências e falhas mantêm pendência ou último dado identificado.
- O lucro total do Itaú usa o perfil da conta consolidada 3.09; Bradesco, Petrobras e Vale usam 3.11. Não há generalização da conta bancária para todos os emissores.
- Capital DFP foi reconciliado para Bradesco, Petrobras e WEG. O adaptador FRE tenta uma composição mais recente validando emitidas e tesouraria no mesmo documento. **Vale e Itaú continuam sem unidade DFP reconciliada**; quando não houver capital FRE validado, exigem entrada manual das ações excluindo tesouraria. Nenhum preço estimado é calculado com esse denominador pendente.
- Fundamentos no banco têm validade de 24 horas e cotações de 30 minutos; ZIPs não têm retenção permanente. Há consulta ao abrir a ação e durante o uso com janela visível; Atualizar dados força consulta. Retratos salvos não são alterados.
- Cotações de mais de 60 minutos são marcadas antigas, inclusive fora do pregão. Não há calendário de mercado nem tratamento completo de eventos societários.

O primeiro carregamento baixa lotes anuais e pode levar alguns instantes. A importação real do Bradesco encontrou 2022 reapresentado: R$ 21.456.770.000. A composição histórica do capital de 2022 possui tesouraria negativa e foi rejeitada, sem corrigir sinal ou escala por suposição. O capital de 31/12/2025 foi importado normalmente.

## Usar

O site porta a planilha fornecida pelo usuário. Selecione o ticker no cabeçalho e edite preço atual e número total de ações em Realidade atual. Em Premissas, informe payout, ROI e taxa de desconto; `(1 − payout) × ROI` preenche as taxas projetadas sem sobrescrever taxas manuais. A planilha chama a segunda entrada de ROE. O crescimento perpétuo começa em 3% em análises novas e pode ser alterado. Na tabela, edite lucros históricos, lucros projetados, taxas de crescimento e perpetuidade. Os quadros mostram o preço por ação e market cap calculados.

A pedido posterior do usuário, novas análises seguem a fórmula original: ações excluindo tesouraria nas novas análises e terminal descontado a 10% fixos, como H31. O indicador é exatamente `(valor estimado − cotação) / valor estimado`. Isso reproduz R$ 17,0694653777 no cenário original. Análises antigas conservam seus dados, fórmulas e resultados salvos.

Digitar uma taxa não apaga um lucro já informado. Como em uma planilha, o lucro literal substitui a fórmula da linha; a taxa digitada continua registrada. Limpe o lucro manual para voltar a calculá-lo a partir da taxa. Campos são aplicados com Enter ou ao sair da célula.

Salve um cenário com nome e reabra em Análises salvas. Criar novo cenário reaproveita o retrato; Nova análise com dados atuais consulta os dados de trabalho. Cada salvamento cria outra análise.

Em Carteira, use Adicionar posição para registrar um lançamento. Compras somam quantidade e custo, incluindo custos informados; vendas preservam o preço médio do saldo restante. A diferença compara o valor disponível com o custo das posições abertas. Não inclui proventos, resultado de posições vendidas ou impostos e não representa rentabilidade histórica total. A consolidação de aportes mostra os fluxos registrados separadamente; saldos iniciais não são aportes.

## Verificar e manter

```powershell
npm run typecheck
npm test
npm run db:check
npm run test:e2e
npm run build
npm run format:check
```

Os testes de banco e navegador criam e removem somente bancos temporários com nomes aleatórios próprios. Não inserem fixtures na carteira de uso. Playwright usa Chrome instalado, web na porta 3100, API na porta 3101 e compilação separada em `apps/web/.next-e2e`.

`npm run test:runtime` compila e verifica a execução conjunta em produção e desenvolvimento nas portas 3200/3201. Consulta páginas e análises e envia JSON inválido, sem gravar dados. Não execute se essas portas já estiverem em uso. `npm run typecheck` também verifica as fronteiras entre os workspaces.

```powershell
npm run data:import -- BBDC3
npm run data:import -- PETR4 --force
npm run db:generate
npm run db:migrate
```

Revise as migrações geradas antes de aplicá-las. Dependências têm versões exatas em package.json e package-lock.json.

## Organização e decisões

`apps/web` contém páginas, interface e proxy HTTP. `apps/api/src/resources` organiza market-data, analyses e portfolio por router, controller, service, repository e schemas conforme necessário. `apps/api/src/db` contém conexão e esquema; `apps/api/drizzle`, as migrações; `apps/api/scripts`, migração, importação e validação de banco. `packages/valuation` contém o motor puro compartilhado; `packages/contracts`, os tipos de transporte e catálogo. `infra/docker/compose.yaml` define somente PostgreSQL; o Compose da raiz encaminha para ele mantendo os comandos anteriores e o volume. `scripts` coordena execução e testes locais. NUMERIC e JSON transportam decimais como strings; cálculos usam Decimal.js com 40 dígitos.

As dependências seguem `web → contracts/valuation` e `api → contracts/valuation`; a comunicação entre aplicações é HTTP. Contracts não depende do motor; o motor usa os contratos. O frontend não importa arquivos da API, e os pacotes compartilhados não dependem de React, Next.js, rede ou banco. Decisões e limites estão em [arquitetura](02-stack-e-arquitetura.md).

Leia [AGENTS.md](AGENTS.md), [escopo](01-escopo.md), [arquitetura](02-stack-e-arquitetura.md), [modelo](03-modelo-de-valuation.md), [fontes](04-dados-e-fontes.md), [design](05-design.md), [plano](06-plano-e-validacao.md), [decisões](07-registro-de-decisoes.md) e [referências](references/README.md). O estado técnico e as evidências atuais estão em [implementação](08-implementacao.md).

A planilha e os originais de referência foram preservados. Sem commit, push ou rebase.
