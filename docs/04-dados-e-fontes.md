# Dados, fontes e evidências

## Carteira ampliada em 06/11/2026

Busca de ações/FIIs/ETFs: brapi `/api/v2/tickers`, respeitando instrumentos ativos e a combinação `stock/stock`, `fund/fii` ou `fund/etf`. Cotação: `/api/quote/{ticker}` com a credencial já configurada. A busca pública pode trazer preço sem data própria; esse preço não é usado para valorar posições. Somente a cotação com data real é aceita.

Tesouro: Bolsai Free `/tesouro`, com `slug`, nome, vencimento e PU de venda/resgate do investidor. A data `reference_date` é conservada como data, sem inventar horário. Não usar preço de compra para substituir PU de resgate ausente. Não consultar histórico Pro. O valor da posição não deduz impostos ou taxas.

Consultas autenticadas de leitura nesta data retornaram HTTP 200 para HGLG11 e BOVA11 (busca e cotação brapi) e para Tesouro na Bolsai. Os primeiros dois foram classificados como FII e ETF respectivamente. Tesouro retornou 58 títulos com referência de 05/11/2026. Isso valida esses casos, não a cobertura de todos os ativos.

Renda fixa privada usa saldo informado pelo usuário, com data explícita e identificação manual. Não há integração de CDB/LCI/LCA nem estimativa automática de rentabilidade. Fontes de consulta: [brapi](https://brapi.dev/docs/acoes/cotacao) e [Bolsai](https://usebolsai.com/docs).

## Critério vigente e testes da Bolsai em 03/11/2026

O usuário aceita ROE/ROI e payout calculados pelo provedor como premissas editáveis. Esta decisão substitui a preferência obrigatória pelo indicador publicado pela empresa descrita nas seções históricas abaixo. Não há janela de média escolhida. Cotação, lucro líquido anual consolidado total e total de ações de todas as classes excluindo tesouraria precisam manter seus critérios e datas validados.

Foram feitas 16 consultas autenticadas de leitura com a chave local, sem gravar no banco ou exibir a credencial. Cadastro de WEG, lista de tickers, cotação de WEG e fundamentos de WEG, Bradesco e Magazine Luiza retornaram HTTP 200. O parâmetro documentado `reference_date` em `/fundamentals/{ticker}` permitiu consultar Bradesco em 2021, 2024 e 2025 e WEG em 2025 no Free. Os endpoints dedicados de histórico de fundamentos, demonstrações financeiras, histórico de preços e dividendos retornaram HTTP 403, exigindo Pro. Ao final, o cabeçalho informou 188 consultas restantes. Referência: [documentação Bolsai](https://usebolsai.com/docs).

Limitações verificadas:

- Bradesco 2025 retornou `net_income` de 23.672.706 em R$ mil, correspondente à parcela da controladora, diferente dos 23.924.636 em R$ mil consolidados totais exigidos. Não substituir o lucro CVM por esse campo.
- Preço e quantidade de ações do Bradesco vieram iguais nas consultas de 2021, 2024 e 2025. A data pedida não comprova que todos os campos sejam históricos.
- Bolsai retornou 11.196.864.781 ações do Bradesco. O [RI do Bradesco](https://www.bradescori.com.br/o-bradesco/governanca-corporativa/estrutura-acionaria/) informa 21.300.000 ações em tesouraria e 11.175.564.781 ações após excluir tesouraria e considerar o aumento de capital homologado em 08/10/2026. A diferença coincide com a tesouraria; o campo não atende diretamente ao denominador requerido neste caso. Não generalizar esse ajuste a outros emissores sem validação.
- Cotação de WEG retornou R$ 48,36 com `trade_date` de 30/10/2026, sem horário. Não apresentar como cotação em tempo real.
- A lista com `bdi_code=02` incluiu códigos de BDRs. Busca de empresas por `WEGE3` retornou zero resultados, embora a consulta direta por ticker tenha funcionado. A substituição da busca requer adaptação e validação de ativos.

A integração foi posteriormente implementada e validada com banco descartável; os resultados desta seção preservam a investigação inicial. Evidências atualizadas de DFP/FRE, indicadores, cotação e armazenamento estão em 08-implementacao.md. Não há garantia de cobertura integral.

Esta é a investigação anterior à implementação. O estado posteriormente validado, a cobertura e as lacunas efetivas estão em [08-implementacao.md](08-implementacao.md).

## Estratégia confirmada

Priorizar fontes gratuitas. A proposta técnica é usar brapi para cotações e documentos públicos da CVM e da própria empresa para fundamentos. Não há integração pronta nem cobertura integral demonstrada.

Não há necessidade universal de contratar a B3 diretamente para este uso. Isso não significa que exista uma API pública gratuita da B3 que forneça tudo, nem que a brapi deva ser descrita como distribuidora licenciada da B3.

## Cotações: brapi

Na consulta feita durante esta conversa, a [FAQ oficial](https://brapi.dev/faq/api-e-gratis-mesmo) informava conta gratuita com 15.000 requisições/mês, um ticker por consulta, atraso aproximado de 30 minutos, histórico de preços de até três meses e sem dividendos. Os quatro tickers sem token são exemplos de teste; a conta gratuita permite outros ativos dentro das condições do plano.

O volume pode atender ao uso pessoal: 30 ações consultadas quatro vezes por dia em 22 dias correspondem a 2.640 consultas de cotação. Isso é uma estimativa de consumo, não um teste de cobertura.

Antes de integrar, conferir documentação, limites e termos atuais. Tratar token no servidor, cotas, indisponibilidade e cache. Exibir horário do dado e horário da coleta quando forem diferentes. Atualizar ao abrir a aplicação e durante seu uso é a direção proposta; o intervalo exato ainda não foi fixado.

A resposta básica não foi confirmada como fonte suficiente de ROE, payout ou quantidade de ações. Não inferir quantidade de ações por `marketCap / preço` como substituto confiável para dados de capital.

Referências: [cotação](https://brapi.dev/docs/acoes/cotacao), [fundamentos nos planos](https://brapi.dev/faq/qual-a-vantagem-real-dos-dados-fundamentalistas-nos-planos-pagos), [planos](https://brapi.dev/pricing), [posição do provedor sobre licenciamento B3](https://brapi.dev/faq/a-brapi-e-distribuidora-licenciada-da-b3).

Planos pagos foram pesquisados apenas como alternativa: a página consultada exibia Startup por R$ 1.199,90/ano e Pro por R$ 1.399,90/ano, com diferentes coberturas. Não são orçamento aprovado nem preços garantidos no futuro. Não exigir plano pago para concluir silenciosamente a primeira versão.

## Lucros anuais: CVM e demonstrações da empresa

- [DFP](https://dados.cvm.gov.br/dataset/cia_aberta-doc-dfp): demonstrações anuais, incluindo DRE e balanços; o portal aponta histórico desde 2010.
- [ITR](https://dados.cvm.gov.br/dataset/cia_aberta-doc-itr): informações trimestrais; o portal aponta histórico desde 2011. Não usar TTM por padrão nesta iteração.
- [FRE](https://dados.cvm.gov.br/dataset/cia_aberta-doc-fre): informações de capital e distribuições, inclusive por classe de ação.

Os conjuntos consultados informam atualização semanal com eventuais reapresentações. Essa é a frequência do lote, não a periodicidade do lucro nem garantia de disponibilização imediata de um fato novo.

No caso confirmado do Bradesco, a conta consolidada `3.11` corresponde ao lucro usado na planilha. `3.11.01` corresponde somente à parcela da controladora e não reproduz esses valores. Não usar demonstrações individuais como se fossem consolidadas, nem assumir que uma estrutura de contas bancária serve sem adaptação para todos os emissores.

Tratar identificadores de empresa, CNPJ/código CVM, associação com tickers, tipo de demonstração, exercício, data de referência, unidade monetária, versão e reapresentações. Mapear ações de uma mesma empresa sem duplicar o histórico contábil.

## Payout e ROE

O usuário prefere o payout informado pela própria empresa. Embora tenha inicialmente mencionado a DRE, foi esclarecido que payout não é rubrica obrigatória da DRE e pode constar em relatório de resultados, notas, apresentações ou FRE. O usuário também aceitou priorizar o ROE anual publicado pela empresa.

Guardar para cada indicador: percentual, exercício/período, fonte e definição publicada. Para payout, distinguir bruto/líquido e lucro contábil/recorrente/ajustado. Para ROE, distinguir ROE/ROAE e seus critérios. Não misturar indicadores de períodos diferentes silenciosamente.

Não substituir a preferência aprovada por um cálculo próprio de ROE com PL médio ou por payout calculado a partir dos pagamentos ocorridos no calendário. Essas foram alternativas discutidas, não a escolha final.

O FRE lista arquivos estruturados de distribuição de dividendos e capital, incluindo classes. Sua existência foi verificada; os dicionários e um fluxo completo de cálculo/importação não foram validados. Não presumir que uma coluna represente exatamente o payout escolhido. Se o dado confiável faltar, permitir entrada manual com fonte e critério.

## Quantidade de ações

Obter emitidas e tesouraria, identificando data e classes. A DFP inclui composição do capital e o FRE inclui informações de capital social e por classe.

No retrato de 31/12/2025 da DFP do Bradesco, o total emitido é 10.592.012.028 e a tesouraria é 15.000.000, logo o denominador do caso de teste é 10.577.012.028. A tesouraria pode mudar; não fixar esse número na aplicação.

## Proveniência e revisões

Cada observação deve permitir identificar a fonte, período, unidade, coleta e versão. Ajustes manuais devem preservar o valor oficial de origem e o valor efetivamente utilizado.

Quando uma fonte reapresentar um exercício, o dado de trabalho passa a refletir a versão mais recente, com indicação de revisão. Análises antigas conservam os dados usados no salvamento. Não reexecutar silenciosamente uma análise histórica com novas entradas.

Cotação ausente ou antiga não deve aparecer como zero ou como atual. Falha de importação deve explicar a pendência e manter a última informação válida identificada, quando houver.

## Evidência: os cinco lucros da planilha

| Exercício | Lucro em reais | Identificação |
| --- | ---: | --- |
| 2021 | 23.380.804.000 | Lucro líquido consolidado IFRS |
| 2022 | 21.217.196.000 | Lucro consolidado IFRS antes da reapresentação por IFRS 17 |
| 2023 | 14.502.765.000 | Lucro líquido consolidado IFRS |
| 2024 | 17.542.153.000 | Lucro líquido consolidado IFRS |
| 2025 | 23.924.636.000 | Lucro líquido consolidado IFRS |

Todos os cinco valores foram encontrados como números publicados. Não foi necessário presumir desconto, anualização ou TTM para explicá-los. Isso não prova de qual site o usuário os copiou.

A [DFP 2025, página 21 do PDF](https://filemanager-cdn.mziq.com/published/80f2e993-0a30-421a-9470-a4d5c8ad5e9f/1a0754a3-c584-4c91-847e-0ed8eaac046d_relatorio_anual_legislacao_societaria_2025.pdf#page=21) traz os valores de 2023 a 2025, em R$ mil, na conta 3.11. Na página 3 do PDF há a composição do capital. A numeração impressa interna difere do índice físico do PDF; localizar também pelo título e conta.

Em 2025, `3.11.01` registra 23.672.706 mil para a controladora e `3.11.02` registra 251.930 mil para não controladores; a soma é 23.924.636 mil. Os valores da planilha incluem ambas as parcelas.

A [publicação oficial de 2023](https://assets.bradesco/content/dam/portal-bradesco/html/pessoajuridica/solucoes-integradas/investimentos-rpps/documentos/bram/docs-financeiros/balanco_patrimonial_2023.pdf) confirma 2021 e a reconciliação de 2022 pela IFRS 17:

`R$ 21.217.196.000 + R$ 239.574.000 = R$ 21.456.770.000`.

O valor de 2022 da planilha é, portanto, um retrato anterior. Em uma nova análise, a regra aprovada é usar a versão oficial mais recente disponível, sem alterar snapshots anteriores.

O PDF de 2T26 fornecido pelo usuário foi preservado em [referências](references/README.md). Na página 7 ele separa recorrente e contábil; na página 45 compara BRGAAP e IFRS atribuíveis ao controlador, para o semestre. Essas medidas não são equivalentes ao consolidado total anual da planilha.

## O que permanece não verificado

- Cobertura real de tickers na conta gratuita escolhida.
- Download, leitura e normalização ponta a ponta dos arquivos da CVM.
- Extração automatizada confiável de ROE e payout para todas as ações.
- Reconciliação dos 65% de payout e 13,93% de ROE do exemplo com documentos oficiais.
- Latência real, estabilidade dos provedores e tratamento completo de eventos societários.
- Atualidade futura de endpoints, planos, termos, links e tabelas consultadas.

Não apresentar qualquer um desses pontos como concluído apenas porque as fontes foram identificadas.
# Busca de ações vigente em 03/11/2026

Busca pública em `GET https://brapi.dev/api/v2/tickers`, filtrada por ações ativas (`type=stock`, `subType=stock`) e pelo código do ticker. Resultados não são persistidos em massa. Apenas ações abertas são cadastradas. Identidade CVM/CNPJ fica nula quando não validada; não se cria identificador artificial nem se aplica o perfil de outro emissor. Importação CVM continua restrita aos perfis validados. Cotação mantém autenticação, cache e rastreabilidade anteriores. Falta de cobertura permite entrada manual com fonte, sem preencher ausência com zero.

