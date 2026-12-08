# Instruções para agentes

## Estado e autorização

Decisão mais recente em 06/11/2026: o usuário autorizou lançamentos de compra/venda para ações, FIIs, ETFs e Tesouro, aportes/resgates em reais para renda fixa privada e observações locais do patrimônio. Esta autorização substitui a exclusão anterior de operações e gráficos de evolução somente no escopo descrito aqui. O botão Adicionar posição permanece e abre Adicionar lançamento. A carteira reúne resumo, destaques, contagem de posições no lucro, evolução observada, distribuição e seções existentes; `/lancamentos` reúne consolidação mensal/anual e histórico pesquisável, filtrável, editável e removível. Não adicionar card de oportunidades nem intervalo personalizado.

Compras recalculam quantidade e custo médio ponderado, incluindo custos informados; vendas baixam o custo proporcionalmente e preservam o preço médio restante. Editar, excluir ou retroagir um lançamento exige revalidar toda a sequência, sem quantidade negativa em qualquer data. Posições anteriores tornam-se saldos iniciais explícitos, datados no dia da migração em America/Manaus, sem inventar compras. Data, quantidade e custo inicial podem ser corrigidos; lançamentos anteriores ao saldo inicial são rejeitados até sua correção. Em renda fixa privada, saldo manual e capital aplicado são independentes: o resgate baixa o custo proporcionalmente ao saldo anterior informado pelo usuário; toda movimentação deixa o saldo atual pendente até nova atualização manual.

Observações guardam a última captura de cada dia local ao abrir ou atualizar a aplicação, com datas reais das fontes. São registros de patrimônio de todos os tipos, distintos dos snapshots de valuation de ações. Não há coleta com a aplicação fechada nem reconstrução de dias sem observação. Correções retroativas recalculam posições, mas não reescrevem observações de dias anteriores. Os gráficos não representam TWR, retorno total ou lucro realizado. Preservar tokens e fonte Inter locais; usar SVG acessível, sem nova biblioteca de gráficos. A implementação e as verificações efetivas devem ser registradas em `docs/08-implementacao.md`.

Em 06/11/2026, o usuário autorizou ampliar a carteira básica com seções por tipo: ações, FIIs, ETFs e Tesouro Direto com identificação e preço das APIs gratuitas. Também escolheu cadastro manual de renda fixa privada (nome, valor aplicado, saldo informado e vencimento opcional). Essa decisão substitui a exclusão anterior desses ativos na carteira. Valuation e snapshots continuam exclusivos de ações; não adicionar modelos de valuation, proventos, tributação ou rentabilidade histórica por causa dessa ampliação. Tesouro aceita frações e usa PU de resgate diário; saldo privado não é cotação nem atualização automática.

Em 03/11/2026, o usuário aprovou explicitamente iniciar o plano de `docs/09-plano-integracao-bolsai-cvm.md`. A implementação integra Bolsai para identidade e indicadores, CVM DFP/FRE para lucro e capital, ações líquidas versionadas nas novas análises e ZIPs temporários. Evidências e limitações estão na seção mais recente de `docs/08-implementacao.md`. Preservar snapshots antigos e não usar histórico Pro da Bolsai.

Em 02/11/2026, o usuário autorizou a reorganização em monorepo com `apps/web`, `apps/api`, `packages` e `infra`, com backend por recursos e verificação dos fluxos existentes. A organização vigente está em `docs/02-stack-e-arquitetura.md`. Next.js contém somente interface e proxy; persistência e importadores ficam na API. Drizzle permanece. Use os comandos da raiz, que compilam os pacotes quando necessário.

Este repositório contém o planejamento aprovado e a primeira implementação de uma aplicação pessoal de carteira e valuation. Em 01/11/2026, depois do handoff documental, o usuário autorizou expressamente a implementação conforme as decisões registradas. O estado técnico e as verificações estão em `docs/08-implementacao.md`.

O pedido inicial autorizava apenas documentos. O pedido posterior de implementação já forneceu a autorização necessária, sem reabrir a entrevista. Preserve o escopo aprovado nas próximas alterações.

Não confunda decisões aprovadas com sugestões técnicas ou verificações pendentes.

## Leitura obrigatória

1. `docs/README.md`.
2. `docs/01-escopo.md`.
3. `docs/02-stack-e-arquitetura.md`.
4. `docs/03-modelo-de-valuation.md`.
5. `docs/04-dados-e-fontes.md`.
6. `docs/05-design.md`, incluindo a imagem referenciada.
7. `docs/06-plano-e-validacao.md`.
8. `docs/07-registro-de-decisoes.md` e `docs/references/README.md`.
9. `docs/08-implementacao.md` para o estado implementado e suas limitações verificadas.

Esses documentos preservam as decisões do usuário. Pedidos posteriores do usuário têm precedência; atualize a documentação ao mudar uma decisão. Se houver conflito não resolvido nos documentos, exponha o conflito antes de alterar o requisito afetado.

## Regras do usuário

- Não fazer commit.
- Não fazer push.
- Não fazer rebase.
- Não esconder suposições ou verificações omitidas.
- Não declarar sucesso sem verificação.
- Não ampliar o escopo sem motivo.
- Escrever código autoexplicativo, com nomes claros e descritivos.
- Evitar comentários no código. Refatorar primeiro se um comentário parecer necessário; usar comentários somente quando absolutamente indispensáveis.

## Requisitos que não podem ser reinterpretados

Atualização posterior em 03/11/2026: o usuário exige cotação com data real, lucro líquido anual consolidado total e quantidade de ações de todas as classes excluindo tesouraria. Esta decisão substitui a aceitação anterior do total sem exclusão de tesouraria nas novas análises. ROE/ROI e payout calculados pelo provedor, inclusive Bolsai, são aceitos como premissas editáveis, com fonte, período e método identificados; não exigir extração do RI para esses indicadores. Nenhuma janela de média foi escolhida. Análises salvas devem preservar seus dados e resultados originais. Novas análises usam `shareBasis: net` e o modelo `spreadsheet-3y-net-v2`. Sem esse campo, preservar o modelo antigo. O capital líquido tem observação própria; nunca reutilizar `issued` com outro significado.

Pedido posterior do usuário: portar a planilha como ela está. Nas novas análises (`calculationMode: spreadsheet`), usar o total de ações informado, terminal descontado a 10% fixos como H31, sem exercício-base exposto, tesouraria ou margem obrigatória. Essa decisão substitui os itens anteriores sobre denominador, terminal e margem abaixo para novas análises. Os modelos antigos permanecem somente para reprodução de snapshots anteriores. Lucro e crescimento são células independentes: digitar uma não apaga a outra; um lucro literal substitui a fórmula daquela célula.

- Stack: Next.js, TypeScript, Tailwind CSS, shadcn/ui, Drizzle e PostgreSQL.
- Somente o PostgreSQL roda em Docker Compose nesta iteração. Next.js e importadores rodam no Windows, fora dos containers.
- Não substituir PostgreSQL por SQLite nem containerizar a aplicação sem nova decisão do usuário.
- Uso pessoal, local, no PC, pelo navegador.
- Primeira iteração: ações brasileiras, valuation e carteira básica. Não implementar o clone completo do Investidor10.
- Manter o modelo simplificado de lucros descontados da planilha, com três anos projetados e perpetuidade. Não substituir por FCFE, FCFF ou desconto de dividendos.
- Aplicar a taxa de desconto escolhida também ao valor terminal; os 10% fixos encontrados na planilha não devem ser reproduzidos.
- Manter o indicador `(valor estimado por ação - cotação) / valor estimado por ação`, conforme pedido explícito. Não trocar pelo upside convencional.
- Usar histórico anual e o último exercício encerrado e divulgado como base padrão; não usar TTM ou anualização por padrão.
- Para reproduzir a planilha, a base é o lucro líquido consolidado total; no Bradesco, os valores identificados são IFRS e incluem não controladores.
- Excluir ações em tesouraria do denominador.
- Priorizar payout e ROE anuais divulgados pela própria empresa e informar seus critérios. Não impor silenciosamente um cálculo alternativo.
- A margem de segurança é escolhida e salva por análise, sem percentual presumido na primeira utilização.
- Salvar os dados usados em cada análise. Atualizações e reapresentações não podem alterar silenciosamente análises antigas.
- Não modificar a planilha original do Google Sheets nem os arquivos de referência.

## Honestidade sobre dados e implementação

A presença de uma fonte pública não comprova uma integração completa ou cobertura de todas as ações. Não mostrar dados de exemplo como dados reais, não transformar ausência em zero e não calcular um preço válido com entrada essencial ausente. Exibir fonte, período, atualização e eventuais ajustes manuais.

Versões fixadas, driver `pg`, CSV/ZIP e evidências estão em `docs/08-implementacao.md`. ROE/payout calculados pela Bolsai são integrados e editáveis; extração genérica de indicadores do RI permanece ausente. Recomendações históricas não equivalem a funcionalidades implementadas ou testes executados.
