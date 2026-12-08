## Extensão vigente: lançamentos e patrimônio em 06/11/2026

Após a ampliação por tipos, o usuário aprovou registrar compras/vendas e aportes/resgates, com gráficos e uma página própria de lançamentos. Esta decisão substitui as restrições anteriores de carteira limitada a quantidade/preço médio, ausência de operações e ausência de evolução, dentro do escopo abaixo. As entradas históricas seguintes são preservadas; não representam uma recusa da extensão aprovada.

| Tema | Decisão aprovada |
| --- | --- |
| Entrada principal | Preservar Adicionar posição e abrir o modal Adicionar lançamento |
| Lançamento | Compra/venda, tipo, ativo, data, quantidade, preço unitário, custos opcionais e total; renda fixa privada usa aporte/resgate em reais |
| Custo | Compra recalcula custo médio ponderado com custos; venda baixa custo proporcional e conserva o preço médio restante |
| Correções | Permitir edição, exclusão e retroatividade, revalidando a sequência inteira sem quantidade negativa; ordem serial estável no mesmo dia |
| Posições anteriores | Migrar para saldos iniciais explícitos, no dia da migração em America/Manaus, preservando quantidade/custo e sem inventar compras |
| Saldo inicial | Data, quantidade e custo corrigíveis; rejeitar operações anteriores até corrigir a data inicial |
| Renda fixa privada | Capital aplicado independente do saldo manual; resgate baixa custo proporcional ao saldo anterior informado; movimentação torna o saldo atual pendente até nova atualização manual |
| Carteira | Patrimônio total, destaques, posições no lucro, evolução observada, distribuição e seções por tipo |
| Lançamentos | `/lancamentos` com consolidação mensal/anual e histórico pesquisável, filtrável, editável e removível; saldos iniciais separados dos aportes |
| Filtros | 3, 6 e 12 meses, 2 anos, todo o histórico e tipo; lista também por operação e busca por ativo; sem intervalo personalizado |
| Observações | Última captura diária durante abertura/atualização local, com datas reais das fontes; última observação mensal no gráfico; sem backfill ou dados de dias sem uso |
| Retroatividade e patrimônio | Recalcular posições e fluxos; preservar observações de dias anteriores como capturadas |
| Arquitetura | `opening_balances`, `portfolio_entries` e `portfolio_observations`; `positions` materializada; recálculo e captura coordenados pelo mesmo advisory lock transacional |
| Interface | Estender tokens, Inter e componentes atuais; SVG com rótulos, tabelas de dados e detalhes por teclado, sem biblioteca adicional de gráficos |

Não foi aprovado card de oportunidades, novos modelos de valuation, TWR, retorno total, lucro realizado, proventos, tributação, integração com corretoras, importação de extratos ou coleta com a aplicação fechada. Implementação e verificações efetivas são registradas em [08-implementacao.md](08-implementacao.md), sem tratar esta decisão como evidência de testes.

## Ampliação básica da carteira em 06/11/2026

O usuário pediu outros tipos de ativos com ticker/identificação e preço da API, separados em seções. Foram incluídos FIIs, ETFs e Tesouro Direto na carteira básica. Ao esclarecer a ausência de cotação gratuita de CDB/LCI/LCA, o usuário respondeu: “Permitir cadastro manual de renda fixa privada também”. Essa decisão substitui a exclusão histórica desses ativos apenas no domínio da carteira. Permanecem fora desta entrega novos valuations, tributação, proventos, extratos e livro de operações. Valores manuais conservam identificação e data; preço ou saldo ausente não vira zero.

## Atualização de 05/11/2026: entrada de valuation

Valuation abre a lista de ações com análises salvas, agrupadas por ticker e ordenadas por salvamento dentro do grupo. A linha exibe o resultado da análise mais recente e cotação disponível; o histórico permite comparar e reabrir cenários. Busca e clique no ticker iniciam nova análise; a troca de ticker dentro do cálculo foi removida. O rótulo preço teto corresponde ao valor projetado por ação, sem aplicar margem. O upside é o indicador salvo em cada análise, com sua cotação original.

# Registro de decisões da conversa

## Atualização vigente de dados em 03/11/2026

Pedido posterior: preparar um plano de implementação para aprovação antes de executar. O usuário aceitou baixar os arquivos da CVM temporariamente, persistir somente os dados necessários das empresas consultadas e apagar os ZIPs após a importação. O plano está em [09-plano-integracao-bolsai-cvm.md](09-plano-integracao-bolsai-cvm.md); o usuário aprovou posteriormente iniciar a implementação. Integração e limpeza restrita do cache foram executadas, conforme 08-implementacao.md.

O usuário aceita ROE/ROI e payout calculados pelo provedor, incluindo Bolsai, porque são premissas que continuará editando. Não exigir que coincidam com os publicados pela empresa. Fonte, período e método continuam registrados; nenhuma janela de média foi definida.

Os campos prioritários são cotação com data real, lucro líquido anual consolidado total e total de ações de todas as classes excluindo tesouraria. A exclusão de tesouraria substitui a decisão anterior de usar o total bruto no porte da planilha. Não confundir com free float nem descontar duas vezes quando a quantidade já for líquida. Preservar análises antigas. As demais fórmulas e os controles visuais não foram alterados por este pedido.

A decisão foi implementada com novo modelo de ações líquidas e preservação dos snapshots antigos. Evidências dos testes autenticados e da comparação com RI estão em 04-dados-e-fontes.md.

Decisão de organização em 02/11/2026: migrar para monorepo npm workspaces com `apps/web`, `apps/api`, `packages` e `infra`. Backend por recursos, inspirado na imagem fornecida, com router/controller/service/repository conforme necessário. Drizzle e PostgreSQL permanecem; a imagem não autoriza trocar por Prisma nem adicionar autenticação. Implementação e testes foram expressamente autorizados pelo usuário. Fórmulas, snapshots, dados e interface devem manter o comportamento existente. Ver a seção vigente de `02-stack-e-arquitetura.md` e as verificações em `08-implementacao.md`.

Decisão visual em 02/11/2026: aplicar a linguagem de cores e componentes da brapi.dev, com fundo escuro neutro, menta, texto claro e bordas discretas, dispensando o brilho verde de fundo. Manter estrutura, Radix Luma e Inter do preset `bKsFBxgG`. Esta decisão substitui o azul anterior; não altera o modelo financeiro.


Atualização posterior: remover o ticker duplicado de Realidade atual; o seletor do cabeçalho permanece. Exibir payout e ROI nas premissas para calcular `(1 - payout) × ROI` e sugerir esse crescimento nos três anos. A planilha chama a segunda entrada de ROE; a interface identifica essa diferença. Taxas manuais por ano continuam preservadas. Novas análises e a restauração iniciam com crescimento perpétuo de 3%, editável; retratos salvos mantêm suas próprias premissas.

Decisão mais recente: a planilha passa a ser o contrato principal do porte, com aceitação expressa de mudanças de lógica. Para novas análises, usar o total informado de ações e o desconto fixo de 10% do terminal; retirar exercício-base da interface e margem/tesouraria/preço teto dos quadros. Os quatro campos de cada realidade seguem a imagem da planilha. Preservar simultaneamente lucro e crescimento digitados. Ver a seção vigente em 03-modelo-de-valuation.md; ela substitui as decisões históricas conflitantes abaixo.

Atualização posterior: o usuário autorizou lucros e taxas de crescimento editáveis diretamente em cada ano projetado e a taxa de perpetuidade na tabela. Os campos de realidade atual, premissas e realidade projetada devem acompanhar a imagem da planilha. A regra anterior que limitava o crescimento a uma única taxa para os três anos foi substituída; veja [modelo de valuation](03-modelo-de-valuation.md).

Este registro distingue decisões finais das propostas anteriores. A primeira entrega foi apenas documental. Em pedido posterior, ainda em 01/11/2026, o usuário autorizou implementar a primeira iteração e usar a skill frontend-design, com organização escalável e limites claros entre módulos. As escolhas técnicas e os testes estão em [08-implementacao.md](08-implementacao.md).

| Tema | Decisão final |
| --- | --- |
| Prioridade | Valuation primeiro, com carteira básica |
| Referência de cálculo | Planilha existente, inspecionada somente para leitura |
| Custo | Priorizar fontes gratuitas; reavaliar API paga apenas diante de lacuna concreta |
| Universo inicial | Ações brasileiras |
| Uso | Somente PC, local, pelo navegador |
| Cotação | Atraso aproximado de 30 minutos aceito, com horário visível |
| Modelo | Lucros descontados por três anos mais perpetuidade |
| Dados e premissas | Histórico automático onde confiável; entradas e premissas editáveis |
| Taxa no terminal | Usar a taxa escolhida, eliminando 10% fixos |
| Indicador percentual | Preservar `(valor projetado - preço atual) / valor projetado` |
| Histórico de lucro | Lucro de cada ano; não TTM por padrão |
| Base padrão | Último exercício anual encerrado e divulgado, com possibilidade de outra base/ajuste |
| Margem | Definida e salva por análise, sem percentual presumido |
| Lucro identificado | Consolidado total; no Bradesco, IFRS incluindo não controladores |
| Payout | Priorizar o publicado pela empresa, com exercício, fonte e critério |
| ROE | Priorizar o anual publicado pela empresa, indicando critério contábil/recorrente |
| Ações | Excluir tesouraria |
| Dados ausentes | Marcar pendência e permitir entrada manual rastreável |
| Reapresentações | Dado de trabalho mais recente, preservando dados de análises antigas |
| Carteira | Ticker, quantidade, preço médio, valor investido, atual e diferença |
| Visual | Dashboard escuro inspirado na imagem do usuário, resumo/premissas à esquerda e tabela à direita |
| Stack | Next.js, TypeScript, Tailwind, shadcn/ui, Drizzle e PostgreSQL |
| Docker | Somente PostgreSQL em Compose, com persistência; aplicação no Windows |
| Estado da entrega atual | Implementação local da primeira iteração, com cobertura e lacunas em 08-implementacao.md |

## Propostas substituídas ou não aceitas

- SQLite foi substituído por PostgreSQL a pedido do usuário.
- O upside convencional `valor estimado / cotação - 1` foi proposto e rejeitado. Não o introduzir como correção.
- Lucro dos últimos 12 meses foi proposto, mas o usuário pediu os lucros de cada exercício anual.
- Lucro atribuível somente à controladora foi sugerido, mas não reproduz os números que o usuário queria preservar. A investigação confirmou o consolidado total.
- ROE calculado pelo sistema com PL médio e payout calculado a partir de pagamentos foram discutidos; a preferência final foi pelos indicadores publicados pela empresa.
- Contratar dados diretamente da B3 não foi estabelecido como requisito.
- O percentual de margem de 20% apareceu como exemplo, não como padrão aprovado.
- Os cinco anos de projeção da imagem não substituem os três anos do modelo acordado.

## Suposições operacionais recomendadas, não novas confirmações de produto

- Interface em pt-BR e operação local de um único usuário, sem login multiusuário nesta etapa.
- App Router/runtime Node.js, consulta externa no servidor e adaptadores separados por fonte.
- Atualização durante a aplicação em execução; frequência exata a escolher e documentar.
- Precisão decimal e armazenamento suficiente para reprodutibilidade; biblioteca exata a escolher.
- Um fluxo de salvamento que preserve versões/cenários, sem sobrescrever silenciosamente.
- Apoio a desktop/notebook; acabamento mobile não é requisito da primeira iteração.

Estas recomendações podem ser resolvidas pelo agente implementador dentro do escopo, registrando decisões. Não tratá-las como autorização para ampliar o produto.

## Pendências do handoff anterior

O estado de resolução desses itens está em [08-implementacao.md](08-implementacao.md); a lista abaixo preserva o registro anterior à implementação.

- Fixar versões de dependências e imagem PostgreSQL.
- Confirmar acesso ao engine Docker e funcionamento no Windows.
- Escolher e testar parsing de CSV/ZIP e seus formatos/codificações.
- Validar cobertura gratuita e obtenção confiável de ROE/payout.
- Definir tratamento explícito de cenários economicamente não interpretáveis, sem inventar preços válidos.
- Definir tipografia, tokens finais, navegação e mecanismo de atalho local.
- Explicitar sugestões iniciais de desconto e perpetuidade; os 20% e 3% do exemplo não são padrões universais aprovados.
- Criar e executar a aplicação e suas verificações quando houver novo pedido de implementação.
# Seletor de ticker aprovado em 03/11/2026

Pedido posterior: remover da página a seção “Fontes e dados utilizados” e permitir completar os dados faltantes diretamente nos campos, sem rolar até uma seção de fontes. Lucro-base ausente passa a ter uma célula vazia editável na tabela. A origem automática das entradas manuais e os valores oficiais continuam preservados no snapshot; nenhuma fórmula foi alterada.

Dropdown compacto alinhado ao tema existente, exibindo somente ticker, com monograma e selo ON/PN preservados. Busca somente pelo código, com consulta ao catálogo público da brapi; sem replicar o catálogo completo no PostgreSQL. A lista inicial contém ações já abertas localmente. Selecionar cadastra o ticker e os dados disponíveis; salvar análise permanece explícito e separado. Confirmar descarte ao trocar com alterações não salvas. Ações sem fundamentos automáticos podem abrir com pendências e entrada manual; sem dados essenciais não há resultado ou salvamento válido. Nenhuma mudança no modelo de cálculo.



## Ajuste de interação da carteira em 06/11/2026

A pedido do usuário, busca e seleção de ativo passam a compartilhar um único campo com sugestões, seleção por clique ou teclado e cancelamento de buscas anteriores. Categorias sem posições não são renderizadas; a seção aparece ao cadastrar o primeiro investimento e desaparece ao remover o último. O botão geral Adicionar posição permite escolher qualquer tipo, mesmo quando sua seção ainda não existe. Essa decisão substitui a apresentação anterior de seções vazias.
