# Carteira

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

O usuário é o próprio proprietário da carteira, que analisa ações brasileiras no PC. O uso é pessoal, local e individual, pelo navegador, com interface em português do Brasil.

## Product Purpose

Reduzir buscas e digitação repetitivas ao reunir os dados necessários para avaliar uma ação pelo modelo da planilha fornecida pelo usuário. Permitir revisar premissas, comparar cenários salvos e acompanhar uma carteira básica.

O sucesso consiste em preencher automaticamente os dados que tenham fonte confiável, permitir completar ou ajustar as entradas e reabrir uma análise com os mesmos dados, fórmulas e resultados do salvamento.

## Positioning

Ferramenta pessoal de valuation por lucros descontados, baseada na planilha do usuário e em cenários reproduzíveis. Não é uma reprodução integral do Investidor10 nem um SaaS. O modelo aprovado e a rastreabilidade dos dados orientam as decisões de produto.

## Operating Context

- Web e API executam no Windows; somente PostgreSQL roda em Docker Compose, com volume persistente. A aplicação é acessada em loopback, normalmente em `http://127.0.0.1:3000`.
- O monorepo usa Next.js, TypeScript, Tailwind CSS, shadcn/ui, uma API Node.js independente, Drizzle e PostgreSQL. `apps/web` contém interface e proxy; `apps/api` concentra persistência e importadores; os pacotes compartilhados contêm contratos e cálculo.
- O ponto de entrada para desenvolvimento é `npm run dev`, executado na raiz após a preparação do ambiente descrita em [docs/README.md](docs/README.md).
- A página inicial apresenta a carteira. `/valuation` lista análises agrupadas por ticker; a busca e o clique na ação iniciam uma análise com dados de trabalho, e o histórico expansível reabre cenários salvos.
- A edição segue o funcionamento da planilha. O usuário altera entradas nas células, revisa os resultados e salva explicitamente um cenário com nome. Cada salvamento cria uma análise; a atualização dos dados de trabalho preserva os cenários anteriores.
- Valores são apresentados em reais, com formatação pt-BR. Os horários locais da interface usam America/Manaus.

## Capabilities and Constraints

### Valuation

- Ações brasileiras, inclusive fora da carteira, selecionadas pelo ticker. A busca não implica cobertura automática de fundamentos de todos os emissores.
- Modelo simplificado de lucros líquidos descontados: três anos projetados e perpetuidade. Não substituir por FCFE, FCFF ou desconto de dividendos, nem apresentar lucro como fluxo de caixa livre calculado.
- Histórico anual e último exercício encerrado e divulgado como âncora interna. Usar lucro líquido consolidado total, incluindo não controladores; não usar TTM ou anualização por padrão.
- Novas análises usam o total de ações de todas as classes excluindo tesouraria, com referência própria e sem dupla subtração. Free float e quantidade média ponderada do lucro por ação não são substitutos.
- ROE/ROI e payout calculados pelo provedor são aceitos como premissas editáveis, com fonte, período e método registrados. O crescimento sugerido é `(1 - payout) × ROE/ROI`, respeitando o arredondamento do modelo. Nenhuma janela de média foi escolhida.
- Lucro e crescimento podem ser informados por ano e permanecem independentes. Um lucro literal substitui a fórmula da célula; limpar esse valor reativa o cálculo pela taxa. Os anos seguintes usam o lucro efetivo anterior.
- O terminal é calculado com a taxa de desconto escolhida e o crescimento perpétuo, mas seu valor presente usa desconto fixo de 10% por três anos, conforme H31 da planilha. Novas análises começam com perpetuidade de 3%, editável. Isso não transforma os demais números do exemplo em padrões universais.
- O indicador é exatamente `(valor estimado por ação - cotação) / valor estimado por ação`. O rótulo Upside/Downside representa diferença em relação ao valor projetado; não representa o retorno convencional sobre a cotação.
- Os quadros principais não exigem margem de segurança nem expõem controles de exercício-base ou tesouraria. Na lista de valuations, o rótulo “Preço teto” mostra o valor projetado por ação, sem aplicar margem. O upside da lista conserva a cotação salva na análise, mesmo quando a cotação de trabalho foi atualizada.
- Dados essenciais ausentes não viram zero e não produzem preço válido nem salvamento válido. Resultados economicamente não interpretáveis recebem tratamento explícito.
- Novas análises usam `shareBasis: net` e `spreadsheet-3y-net-v2`. Retratos antigos conservam seus dados, fórmulas e resultados; não migrar silenciosamente seu significado.

### Dados e proveniência

- Priorizar fontes gratuitas. brapi fornece busca e cotação; Bolsai fornece identidade e indicadores editáveis; CVM DFP/FRE fornece lucro anual e capital quando os critérios puderem ser validados. Não exigir endpoints Pro da Bolsai.
- Cobertura é parcial. Rubricas ou unidades não reconciliadas, capital sem tesouraria identificada e indicadores ausentes permanecem pendentes e permitem entrada manual identificada.
- Cotação conserva a data real do preço e eventual horário disponível, separados da coleta. Atraso aproximado de 30 minutos foi aceito; não prometer tempo real.
- Dados locais podem abrir antes da coleta em segundo plano. Ajustes manuais e observações oficiais originais são preservados. Falhas de atualização mantêm a última informação válida identificada, quando houver.
- Proveniência, períodos, unidades, versões e ajustes permanecem nos dados e snapshots. A seção dedicada de fontes foi removida da página por decisão do usuário; isso não autoriza descartar a rastreabilidade.
- Somente dados necessários das empresas consultadas permanecem no PostgreSQL. ZIPs CVM são temporários e removidos após leitura; não persistir o catálogo inteiro nem manter os lotes por conveniência.

### Carteira básica

- Seções de Ações, FIIs, ETFs, Tesouro Direto e Renda fixa privada, com subtotais e resumo geral, conforme pedido de 06/11/2026.
- Ações/FIIs/ETFs usam busca e cotação brapi por tipo do provedor; quantidade inteira e preço médio informados pelo usuário. Valuation é exclusivo de ações.
- Tesouro usa identificação, vencimento e PU diário de resgate da Bolsai Free; quantidade fracionária com até duas casas e preço médio por título.
- Renda fixa privada usa nome, valor aplicado, saldo manual com data e vencimento opcional. Sem saldo informado, o valor atual permanece pendente; não há API ou cálculo de rendimento desses contratos.
- Valor investido é quantidade × preço médio; valor atual é quantidade × cotação disponível. Mostrar diferenças em reais e percentual, respeitando dados ausentes e cotações antigas.
- Essa diferença não é rentabilidade histórica total: não inclui dividendos, fluxos de caixa, taxas ou impostos não informados.

### Limites de escopo e decisões abertas

- A ampliação de 06/11/2026 inclui os cinco tipos de ativo da carteira básica descritos acima. Não inclui importação de extratos, integração com corretoras, envio de ordens, livro completo de operações, tributação, controle de proventos ou gráficos de rentabilidade histórica.
- Não inclui hospedagem pública, autenticação multiusuário, containers para a aplicação ou atualização com o PC desligado. Mobile não é uma entrega obrigatória.
- Não há cobertura integral demonstrada, calendário de pregão, tratamento completo de eventos societários, extração genérica de PDFs/RI ou garantia de calendários fiscais não civis.
- Não há janela de média de indicadores aprovada. Novas necessidades fora do escopo exigem decisão do usuário; não preencher essas lacunas com suposições.

## Brand Commitments

O nome presente na interface é “carteira”, acompanhado de “Caderno de valor”. A linguagem de trabalho é português do Brasil, com termos financeiros e distinção explícita entre observações, entradas manuais e resultados do modelo.

As decisões visuais e as referências já aprovadas estão em [docs/05-design.md](docs/05-design.md). Este registro de produto não substitui essa autoridade nem autoriza uma mudança de identidade.

## Evidence on Hand

- [docs/AGENTS.md](docs/AGENTS.md) define regras obrigatórias e leituras. [docs/README.md](docs/README.md), [escopo](docs/01-escopo.md), [modelo](docs/03-modelo-de-valuation.md) e [decisões](docs/07-registro-de-decisoes.md) preservam o histórico aprovado. Decisões posteriores explicitamente identificadas prevalecem sobre as regras históricas substituídas.
- [docs/08-implementacao.md](docs/08-implementacao.md) registra testes e limitações de entregas anteriores; esses registros não equivalem a testes reexecutados nesta inicialização. O código atual confirma as rotas de carteira/valuation e o tratamento do terminal em [snapshot-model.ts](packages/valuation/src/snapshot-model.ts).
- A planilha original foi inspecionada somente para leitura; fórmulas e exemplos estão transcritos em [docs/03-modelo-de-valuation.md](docs/03-modelo-de-valuation.md). Não alterar a planilha nem os arquivos originais de referência.
- [docs/references/README.md](docs/references/README.md) identifica a referência de layout, a captura de lucros e o relatório Bradesco 2T26. Números de exemplos e fixtures não são dados atuais nem recomendações de investimento.
- As integrações possuem evidências documentadas para casos específicos, sem comprovar cobertura de todas as ações. Não fabricar dados, resultados, promessas de atualização ou alegações de cobertura.

## Product Principles

1. Automatizar o preenchimento confiável sem esconder lacunas ou impedir ajustes identificados.
2. Preservar o significado da planilha e das decisões posteriores, inclusive quando diferirem de convenções financeiras usuais.
3. Manter cada análise reproduzível e separar seus dados salvos dos dados de trabalho atualizáveis.
4. Tornar ausência, desatualização, origem e edição manual compreensíveis; nunca transformar incerteza em zero ou em resultado válido.
5. Priorizar a tarefa pessoal no PC e a leitura dos números, preservando o escopo aprovado.

## Accessibility & Inclusion

Desktop e notebook são os alvos principais. Manter navegação por teclado, foco visível, rótulos de campo, tabelas sem sobreposição e valores numéricos legíveis. Variações positivas e negativas precisam de sinais ou texto além da cor. Não foi estabelecido um padrão normativo específico nem uma necessidade assistiva individual.


## Ajuste de interação da carteira em 06/11/2026

A pedido do usuário, busca e seleção de ativo passam a compartilhar um único campo com sugestões, seleção por clique ou teclado e cancelamento de buscas anteriores. Categorias sem posições não são renderizadas; a seção aparece ao cadastrar o primeiro investimento e desaparece ao remover o último. O botão geral Adicionar posição permite escolher qualquer tipo, mesmo quando sua seção ainda não existe. Essa decisão substitui a apresentação anterior de seções vazias.
