# Direção visual e interação

## Extensão da carteira e lançamentos em 06/11/2026

A extensão preserva a linguagem vigente: fundo preto, superfícies neutras escuras, acento menta, fonte Inter local, algarismos tabulares, bordas discretas e componentes atuais. `apps/web/src/app/globals.css` e `workspace.css` continuam sendo as fontes dos tokens; esta entrega não define nova identidade, não cria `DESIGN.md` e não autoriza corrigir divergências visuais fora do fluxo aprovado. A composição histórica de valuation abaixo continua própria daquela tela; não impede os novos resumos e gráficos da carteira.

A página Carteira apresenta três resumos compactos: Patrimônio total, Destaques da carteira e Posições no lucro. Os destaques comparam a variação sobre o custo de posições abertas; a contagem identifica lucro, prejuízo, neutralidade e dados pendentes. Em seguida, Evolução do patrimônio e Ativos na carteira mostram observações e distribuição, antes das seções existentes por tipo. Categorias sem posições continuam ocultas. Não incluir card de oportunidades.

Adicionar posição mantém seu rótulo e abre Adicionar lançamento. O modal permite compra/venda, tipo, busca/seleção do ativo no combobox existente, data, quantidade, preço unitário, custos opcionais e total. Para renda fixa privada, usar Aporte/Resgate e valor em reais, com saldo anterior obrigatório no resgate. Exibir a pendência de novo saldo manual após a movimentação. Manter correção de saldo inicial e saldo manual como fluxo distinto, com data, quantidade e custo inicial claros. Explicar conflitos cronológicos no contexto da operação.

A navegação acrescenta Lançamentos em `/lancamentos`. A página reúne Consolidação de aportes mensal/anual e Histórico de lançamentos pesquisável, com edição e exclusão. Os filtros de período oferecem 3, 6 e 12 meses, 2 anos e todo o histórico; os de tipo usam as categorias vigentes. A lista também filtra por operação e busca por ativo. Não oferecer intervalo personalizado. Saldos iniciais aparecem identificados separadamente, sem serem apresentados como compras ou aportes.

Gráficos são SVG, com rótulos, legendas e valores acessíveis, alternativa tabular e detalhes alcançáveis por teclado. Cor deve acompanhar texto/sinal, sem ser o único meio de distinguir séries ou resultados. Foco visível e rótulos dos filtros permanecem obrigatórios. A evolução identifica a data da última observação mensal e a presença de preços antigos; meses sem captura ficam sem dados. Distribuição incompleta permanece pendente. Tabelas e controles devem caber no contêiner ou oferecer rolagem contida em larguras menores, sem sobreposição.

Usar os termos custo das posições, valorização/desvalorização observada e compras/aportes ou vendas/resgates conforme o gráfico. Não chamar essas medidas de retorno total, TWR ou lucro realizado. Capturas antigas preservadas podem divergir das posições atuais após uma correção retroativa; essa distinção precisa ficar clara na ajuda do histórico.

## Seções da carteira em 06/11/2026

A carteira exibe Ações, FIIs, ETFs, Tesouro Direto e Renda fixa privada em seções, cada uma com contagem, valor atual/subtotal conhecido e ação de adicionar. A tabela e o resumo geral preservam as cores, tipografia e componentes vigentes. Seções vazias usam uma linha compacta. O formulário permite escolher tipo e buscar/selecionar o ativo da API. Tesouro mostra nome e vencimento, quantidade fracionária e PU de resgate. Renda fixa manual mostra nome, aplicado, saldo e data, sem ticker artificial visível ou cotação inventada. Só ações têm acesso ao valuation. Datas sem horário são formatadas diretamente, evitando mudar o dia pela conversão de fuso.

## Navegação e Ibovespa em 05/11/2026

A página inicial continua sendo a carteira. O usuário aprovou a segunda proposta de cabeçalho: marca em uma linha, navegação na linha seguinte e Ibovespa discreto junto ao botão de atualizar cotações. O índice mostra pontuação, variação e data e horário em Manaus; a fonte brapi fica na descrição acessível ao passar o mouse, sem rótulo abaixo do índice. A disponibilidade depende da resposta e do plano do provedor.

## Lucro projetado manual em 05/11/2026

Lucros projetados digitados pelo usuário exibem o selo “Manual” na mesma célula, sem mudar a cor do número nem adicionar coluna. Mouse ou foco no selo abre a explicação “Valor informado por você. A taxa de crescimento não altera este lucro.” Em cenários editáveis, a ação “Usar fórmula” remove somente o lucro manual daquela linha, preservando a taxa registrada. Cenários salvos mantêm o selo e a explicação, sem ação de alteração.

## Direção vigente em 02/11/2026

O fundo da página passou a ser preto total `#000000` por pedido posterior do usuário; os cards mantêm seus próprios tons escuros.

Atualização posterior: cards neutros em `#0D100F`, campos editáveis com suas superfícies anteriores e sem traço como placeholder. Valores calculados ausentes continuam identificados como indisponíveis.

Após aplicar o preset shadcn `bKsFBxgG` (Radix Luma, Inter e Lucide), o usuário escolheu a linguagem visual da brapi.dev como referência e dispensou o fundo verde com brilho. Esta decisão substitui a paleta azul descrita abaixo. Preservar o layout, os componentes e a tipografia atuais.

Paleta: fundo carvão `#0B0D0C`, painel neutro `#151817`, superfície elevada `#202522`, texto `#F4F7F5`, acento menta `#38D9A4` e superfície de projeção `#17221E`. Acentos em botões, foco e projeções; bordas discretas, botões arredondados e nenhum gradiente de fundo. Variações positivas usam verde suave e sinais; negativas e avisos mantêm cores próprias.

A tabela continua dominante à direita e as premissas ficam à esquerda. A revisão visual descartou reproduzir o brilho do hero da brapi porque a função da tela é leitura e edição financeira. A fonte Inter é distribuída localmente.


Atualização vigente: os quadros de realidade atual e projetada seguem os quatro campos da imagem da planilha. Entradas editáveis ficam na própria célula. Foram retirados exercício-base, tesouraria, margem e preço teto da interface principal. Lucros anuais, projeções e crescimento são editáveis na tabela; valores derivados continuam somente para leitura.

## Referência aprovada

![Referência visual fornecida pelo usuário](references/valuation-layout-reference.png)

A imagem fornecida pelo usuário é a referência principal. O usuário pediu algo parecido com ela; a direção aprovada é um dashboard financeiro escuro e compacto, com premissas e resumo à esquerda e uma tabela ampla à direita. Não reinterpretar como uma landing page, interface promocional ou coleção genérica de cards.

O vídeo/pessoa sobreposto na imagem pertence à captura de origem e não integra a aplicação. Avatar, nome, notificações e botões de ajuda da captura não autorizam funcionalidades fictícias ou multiusuário.

## Composição

- Cabeçalho discreto com identificação da aplicação e seleção/busca da ação.
- Coluna esquerda menor, com dados atuais, premissas, resultado projetado e ações de salvar.
- Área direita dominante, com tabela anual de lucro, crescimento e valor presente.
- Separação visual entre anos históricos, três anos futuros e linha de perpetuidade.
- Carteira básica como área ou tela secundária, sem deslocar o valuation do centro da primeira iteração.
- Estados de dado ausente, desatualizado, carregando e editado manualmente no contexto do campo afetado.

Esquema de orientação, não medidas fechadas:

```text
┌────────────────────────────────────────────────────────────────┐
│ Aplicação                 Ação / busca               Atualização│
├──────────────────────┬─────────────────────────────────────────┤
│ Realidade atual      │ Ano    Lucro líquido   Crescimento   VPL │
│ Cotação / ações      │ Histórico anual                         │
│                      │                                         │
│ Premissas editáveis  ├─────────────────────────────────────────┤
│ Payout / ROE         │ Projeção ano 1                          │
│ Crescimento          │ Projeção ano 2                          │
│ Desconto / perpétuo  │ Projeção ano 3                          │
│                      │ Perpetuidade                            │
│ Realidade projetada  └─────────────────────────────────────────┤
│ Valor por ação       │ Fontes, período e detalhes da análise   │
│ Margem / preço teto  │                                         │
│ Indicador percentual │                                         │
│ Salvar análise       │                                         │
└──────────────────────┴─────────────────────────────────────────┘
```

O exemplo visual mostra cinco projeções, mas serão três conforme o modelo aprovado. O destaque visual de uma célula não aprova edição livre de qualquer resultado derivado; os campos editáveis devem corresponder às entradas e premissas documentadas.

## Tratamento visual confirmado

- Fundo quase preto, superfícies em cinza azulado e separadores discretos.
- Azul para projeções, foco e campos ativos.
- Verde e vermelho para variações positivas e negativas, acompanhados de sinais/texto para não depender apenas de cor.
- Dados numéricos alinhados à direita, com algarismos tabulares e formatação consistente.
- Hierarquia compacta e boa leitura; preservar espaço para a tabela.
- Sem efeitos decorativos que prejudiquem a leitura dos números.

## Tokens e tipografia: proposta de implementação

Os valores abaixo são sugestões para reproduzir a referência, não escolhas de cores exatas confirmadas pelo usuário:

| Token | Valor inicial sugerido |
| --- | --- |
| Fundo | `#0F171B` |
| Painel | `#1B232E` |
| Superfície de campo | `#222A30` |
| Texto principal | `#F2F5F7` |
| Texto secundário | `#A5AEB8` |
| Acento azul | `#39A9DE` |

Escolher tons acessíveis de verde/vermelho e verificar contraste no contexto. Definir tipografia sans-serif legível, números tabulares, pesos e escala coerentes com a referência; a família exata ainda não foi decidida. Não carregar uma fonte remota como condição para a aplicação local funcionar.

## Interação

- Selecionar ação e carregar os dados com indicação de fonte e período.
- Permitir edição das entradas e premissas, distinguindo valor oficial de ajuste manual.
- Recalcular os resultados de trabalho sem sobrescrever uma análise salva.
- Salvar análise com identificação suficiente para reabrir e distinguir cenários.
- Mostrar margem, valor estimado e preço teto como conceitos separados.
- Mostrar a fórmula do indicador aprovado em ajuda acessível; não corrigir seu denominador durante o design.
- Exibir atualização da cotação e atualização dos fundamentos separadamente quando necessário.
- Fornecer feedback claro de salvamento, pendência, indisponibilidade e erro.
- Não exibir controles decorativos sem ação real. Se houver opção de restaurar premissas, deixar claro que ela não apaga análises salvas.

## Formatação e qualidade

Português do Brasil, valores em reais e percentuais legíveis. Guardar datas de fonte sem convertê-las silenciosamente em outro período. Para horários da interface local, considerar America/Manaus e identificar o fuso quando houver ambiguidade com o horário de mercado.

O PC é o alvo principal. Garantir usabilidade em larguras de desktop e notebook, foco visível, navegação por teclado, rótulos de campo e tratamento de tabelas sem sobreposição. Mobile não é uma entrega obrigatória desta iteração.

Na implementação, revisar screenshots da tela contra esta referência usando dados financeiros reais verificados ou fixtures explicitamente identificadas. Não aprovar o resultado visual apenas pelo fato de os componentes shadcn estarem renderizados.
# Seletor vigente em 03/11/2026

Correção posterior: a tabela mantém todos os exercícios do início da cobertura ao ano-base, incluindo anos sem dados. Cada lucro ausente fica vazio e editável. Anos importados ou preenchidos anteriormente também são preservados.

Pedido posterior do mesmo dia: dados ausentes são preenchidos diretamente nos campos da tela principal. A tabela sempre oferece a linha do lucro-base, mesmo sem histórico automático, com entrada vazia quando ausente. A seção “Fontes e dados utilizados” foi removida da página. A taxa de desconto vazia também não exibe placeholder. Resultados derivados indisponíveis mantêm sua indicação de ausência; não são entradas manuais.

O cabeçalho mostra apenas o ticker, mantendo monograma e classe ON/PN. Popover compacto com superfície neutra escura, bordas discretas e foco menta. Busca pelo ticker no topo, lista local inicial, resultados externos ao digitar, estados de carregamento, vazio e erro com tentativa novamente. Setas e Enter selecionam; Escape fecha e devolve foco. A troca com edições não salvas exige confirmação.



## Ajuste de interação da carteira em 06/11/2026

A pedido do usuário, busca e seleção de ativo passam a compartilhar um único campo com sugestões, seleção por clique ou teclado e cancelamento de buscas anteriores. Categorias sem posições não são renderizadas; a seção aparece ao cadastrar o primeiro investimento e desaparece ao remover o último. O botão geral Adicionar posição permite escolher qualquer tipo, mesmo quando sua seção ainda não existe. Essa decisão substitui a apresentação anterior de seções vazias.


## Confirmações da carteira em toast

Em 06/11/2026, a pedido do usuário, confirmações de posição salva e removida passam a usar toast discreto no canto inferior direito, fora do fluxo da página, por quatro segundos, com fechamento manual e anúncio acessível. Erros continuam junto à operação.
