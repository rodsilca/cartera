# Modelo de valuation

## Atualização de dados e denominador em 03/11/2026

O usuário confirmou que o denominador deve considerar o total de ações de todas as classes menos as ações em tesouraria. Esta decisão substitui o uso anterior do total sem exclusão de tesouraria no porte da planilha. Se a fonte já entregar a quantidade líquida validada, não descontar a tesouraria uma segunda vez. Não usar free float ou quantidade média ponderada do lucro por ação como substitutos. Análises antigas mantêm seus dados, fórmulas e resultados originais.

O lucro-base e o histórico continuam sendo anuais e consolidados totais, incluindo não controladores. Cotação deve conservar a data real do dado e eventual horário disponível. ROE/ROI e payout calculados pelo provedor são aceitos como premissas editáveis, com fonte, período e método registrados; não precisam reproduzir os indicadores publicados no RI. Nenhuma janela ou método de média foi definido.

Implementado em 03/11/2026: novas análises incluem `shareBasis: net`, observação/ajuste `net` e versão `spreadsheet-3y-net-v2`. O líquido validado ou manual é passado ao motor com tesouraria zero para impedir dupla subtração. Snapshots sem essa marca continuam no modo anterior. Verificações em 08-implementacao.md. As demais fórmulas, inclusive os 10% fixos no desconto do terminal do porte da planilha, não foram alteradas por esta decisão.

## Decisão vigente: porte da planilha

O usuário pediu posteriormente para esquecer os controles de exercício-base e portar a planilha fornecida como está, aceitando as mudanças de lógica. A planilha foi relida pelo Google Drive, incluindo fórmulas C17:C30 e F26:H32. Novas análises usam `spreadsheet-3y-v1`: três projeções, total de ações informado sem subtração de tesouraria, terminal calculado com a taxa escolhida mas descontado a 10% fixos como H31, indicador `(preço projetado − preço atual) / preço projetado`, sem margem obrigatória. O cenário da planilha deve produzir R$ 17,0694653777 por ação e indicador de 4,9179359701%. As regras anteriores abaixo documentam versões antigas e não definem o novo porte.

Os campos visíveis de realidade atual são ticker, preço por ação, número total de ações e market cap calculado. Realidade projetada mostra preço por ação, o mesmo número total de ações, market cap e Upside/Downside. Exercício-base, tesouraria, margem e preço teto foram retirados desses quadros. O último histórico anual é apenas a âncora interna da sequência de anos.

Lucros históricos e projetados podem ser digitados diretamente. Lucro e crescimento digitados na mesma linha são preservados. Como em uma planilha, um lucro literal substitui a fórmula da célula; a taxa permanece registrada e volta a calcular o lucro quando o valor manual é limpo. Dados oficiais originais e snapshots anteriores são preservados. Não se aplica automaticamente a taxa digitada ao lucro literal, pois isso mudaria o significado da célula.

## Atualização de interação e projeções

O usuário autorizou a edição diretamente nas três linhas projetadas e na linha de perpetuidade. Cada ano pode receber lucro ou crescimento manual: o lucro informado substitui a projeção daquele ano e determina o crescimento exibido; o crescimento informado calcula o lucro a partir do ano anterior. Os anos seguintes usam o lucro efetivo anterior. A perpetuidade usa o lucro efetivo do terceiro ano e sua própria taxa editável. Valores presentes, valor da empresa e preço por ação continuam calculados. As entradas por ano são armazenadas no retrato da análise; análises antigas continuam exibindo o resultado salvo. Os demais critérios aprovados, inclusive desconto do terminal e exclusão de tesouraria, permanecem válidos. Esta decisão substitui a restrição anterior de crescimento único nos três anos.

## Identidade do modelo

O usuário escolheu manter o modelo da planilha: projeção de lucros líquidos descontados durante três anos, acrescida de perpetuidade. Não substituir por um modelo baseado em fluxo de caixa livre. Não apresentar lucro líquido como se fosse FCFE ou FCFF calculado.

Fonte original: [planilha compartilhada](https://docs.google.com/spreadsheets/d/1FAGeiw_rNIbnCpMVksP6oBc7Q3m0rMZ-kkygGPBNipg/edit). Título observado: “Valuation com Fluxo Futuro do Warren Buffett | Imersão a Tríade dos Dividendos”. Aba: `Página1`, sheetId `0`.

A planilha foi lida sem alterações. A documentação abaixo permite implementar o cálculo sem depender de acesso ao Google Sheets.

## Entradas e unidades

| Símbolo | Significado |
| --- | --- |
| `L0` | Lucro líquido anual escolhido como base, em reais |
| `p` | Payout, como fração: 65% = 0,65 |
| `roe` | ROE anual, como fração |
| `r` | Taxa anual de desconto, como fração |
| `gInf` | Crescimento anual na perpetuidade, como fração |
| `Nemitidas` | Total de ações emitidas, incluindo classes abrangidas pelo modelo |
| `Ntesouraria` | Ações mantidas em tesouraria |
| `P0` | Cotação por ação utilizada na análise, em reais |
| `m` | Margem de segurança escolhida para aquela análise, como fração |

O lucro padrão é o do último exercício anual encerrado e divulgado. O usuário quer visualizar o lucro de cada ano. Não trocar por lucro recorrente, TTM ou uma multiplicação do resultado trimestral para anualizar.

O consolidado total foi identificado como a base da planilha, incluindo não controladores. Payout e ROE serão priorizados como divulgados pela empresa; registrar se seus critérios diferem do lucro utilizado. Não alterar um indicador silenciosamente para forçar compatibilidade.

## Fórmulas aprovadas

1. Crescimento calculado: `gCalculado = (1 - p) * roe`.
2. Crescimento aplicado: `g = ROUND(gCalculado, 4)` na representação fracionária, seguindo a planilha. Exemplo: 0,048755 vira 0,0488, exibido como 4,88%.
3. Projeções: `Lt = L0 * (1 + g)^t`, para `t = 1, 2, 3`.
4. Valores presentes: `VPt = Lt / (1 + r)^t`.
5. Terminal ao final do terceiro ano: `VT = L3 * (1 + gInf) / (r - gInf)`.
6. Valor presente do terminal: `VPterminal = VT / (1 + r)^3`.
7. Valor estimado da empresa: `V = VP1 + VP2 + VP3 + VPterminal`.
8. Ações consideradas: `N = Nemitidas - Ntesouraria`.
9. Valor estimado por ação: `Pestimado = V / N`.
10. Indicador da planilha: `indicador = (Pestimado - P0) / Pestimado`.
11. Preço teto: `Pteto = Pestimado * (1 - m)`.

O crescimento calculado é a sugestão padrão. O usuário pode substituir o crescimento de cada ano ou informar diretamente o lucro projetado, conforme a atualização acima. O crescimento informado é arredondado a quatro casas fracionárias. Quando o lucro é informado, a variação exibida é calculada em relação ao lucro efetivo do ano anterior, quando este permite comparação.

Preservar o comportamento de arredondamento de `ROUND` da planilha, inclusive em valores negativos. Não arredondar cada lucro projetado ou valor presente para centavos antes de concluir o cálculo. Separar precisão do cálculo da formatação de exibição.

As premissas são editáveis. A edição do lucro-base pode gerar um valor manual/ajustado; não sobrescrever o dado oficial para isso. Mudanças de premissas recalculam os resultados de trabalho; salvamento gera uma análise identificável.

Na tabela histórica, a variação de lucro entre exercícios consecutivos é `lucroAno / lucroAnoAnterior - 1`, quando o denominador permite interpretação. Ela é informativa e não determina o crescimento projetado. Mostrar ausência de comparação quando faltarem exercícios ou houver denominador zero, sem inventar uma taxa. Os anos históricos não possuem valor presente no cálculo aprovado.

## Diferenças intencionais e não negociáveis

### Taxa no terminal

A célula H31 original usa 10% fixos enquanto as demais projeções usam C22. O usuário aceitou aplicar a taxa escolhida em todo o cálculo. A fórmula nova deve referenciar `r` também no terminal. Manter o restante do modelo não significa reproduzir esse 10% fixo.

### Indicador percentual

O usuário rejeitou expressamente mudar o denominador para a cotação. Usar exatamente `(Pestimado - P0) / Pestimado`.

Se a tela mantiver o rótulo “Upside / Downside”, mostrar a definição junto ao indicador ou em ajuda acessível: “Diferença em relação ao valor projetado”. Não comunicar esse número como o retorno convencional sobre a cotação ou como probabilidade de segurança. Não usar preço teto no lugar de `Pestimado` nessa fórmula.

### Tesouraria e classes

Excluir ações em tesouraria. Não confundir ações emitidas com free float, capital autorizado ou quantidade de uma única classe.

Mantém-se a simplificação da planilha de distribuir uniformemente o valor por todas as ações consideradas. Onde ON/PN tiverem direitos econômicos diferentes, informar a simplificação; não aplicar um ajuste por classe não aprovado.

### Margem de segurança

Não há percentual global confirmado. Pedir a margem na primeira análise e salvá-la individualmente. Não interpretar um campo vazio como margem zero. 20% nos exemplos deste documento é somente uma demonstração numérica.

## Mapeamento da planilha inspecionada

| Célula | Conteúdo/fórmula observada | Tratamento no sistema |
| --- | --- | --- |
| C16 | BBDC3 | Ticker selecionado |
| C17 | 16,23 | Cotação do cenário, não cotação atual confirmada |
| C18 | 10.592.012.028 | Ações emitidas; subtrair tesouraria no sistema |
| C19 | `=C17*C18` | Market cap atual observado na planilha |
| C22 | 20% | Taxa editável; o valor não é regra universal |
| F22:F26 | Lucros de 2021 a 2025 | Histórico anual |
| F26 | 23.924.636.000 | Base usada no cenário original |
| K21 | 65% | Payout manual do cenário original |
| K24 | 13,93% | ROE manual do cenário original |
| K27 | `=(1-K21)*K24` | Crescimento calculado |
| G27:G29 | `=ROUND(K27;4)` | Crescimento aplicado nos três anos |
| F27:F29 | Lucro anterior multiplicado por `1 + crescimento` | Projeções para 2026, 2027, 2028 no exemplo |
| H27:H29 | Lucro projetado dividido por `(1+C22)^t` | Valores presentes |
| G31 | 3% | Crescimento perpétuo manual do cenário original |
| F31 | `=F29/((1+C22)/(1+G31)-1)` | Equivale à fórmula de terminal acima |
| H31 | `=F31/(1+0,1)^3` | Substituir 10% fixos pela taxa escolhida |
| H32 | `=SUM(H27:H31)` | Valor estimado, com H30 vazio |
| C27 | `=C29/C28` | Valor estimado por ação |
| C30 | `=(C27-C17)/C27` | Preservar a fórmula solicitada |

O bloco separado de 2029 em K30:N30 não participa do resultado original. Não adicioná-lo à projeção. F32 soma linhas históricas, projetadas e terminal, mas não alimenta o preço final; não usar essa soma como valor da empresa.

A observação textual sobre Selic na planilha não calcula C22. Não criar vínculo automático com Selic nem transformar médias antigas em taxas atuais sem nova decisão.

O market cap atual de C19 é informativo e não alimenta o preço estimado. Não depender dele para obter quantidade de ações ou para executar o valuation. Se a interface mostrar valor de mercado fornecido por terceiros e uma aproximação calculada pelo modelo, identificar os critérios em vez de tratá-los como necessariamente iguais.

Desconto de 20% e perpetuidade de 3% são valores do exemplo inspecionado. Não foram confirmados como padrões universais para todas as ações. Reutilizar as premissas de uma análise reaberta; para análises novas, qualquer sugestão inicial deve ser explícita e editável.

## Caso numérico de conferência

Valores históricos do cenário original: lucro 2025 de R$ 23.924.636.000; payout 65%; ROE 13,93%; desconto 20%; perpetuidade 3%; cotação R$ 16,23; emitidas 10.592.012.028. Os valores de payout/ROE são entradas da planilha, não foram reconciliados com fonte oficial nesta conversa.

Para conferir a exclusão de tesouraria, usar 15.000.000 de ações em tesouraria, conforme a composição do capital da DFP de 31/12/2025. Isso é um retrato histórico e não uma quantidade atual garantida.

| Resultado | Valor aproximado |
| --- | ---: |
| Crescimento antes de arredondar | 4,8755% |
| Crescimento aplicado | 4,88% |
| Lucro projetado ano 1 | R$ 25.092.158.236,8000 |
| Lucro projetado ano 2 | R$ 26.316.655.558,75584 |
| Lucro projetado ano 3 | R$ 27.600.908.350,023124992 |
| Valor terminal antes de desconto | R$ 167.229.032.944,25776 |
| Valor presente do terminal a 20% | R$ 96.776.060.731,63065 |
| Valor estimado da empresa | R$ 151.934.395.732,51151 |
| Ações excluindo tesouraria | 10.577.012.028 |
| Valor por ação excluindo tesouraria | R$ 14,3645857006 |
| Indicador original, com cotação de R$ 16,23 | -12,9862032799% |
| Preço teto com margem ilustrativa de 20% | R$ 11,4916685605 |

Controles de diagnóstico: a fórmula original, com terminal a 10% e todas as ações, produz aproximadamente R$ 17,0694653777; corrigir somente a taxa do terminal, ainda com todas as ações, produz R$ 14,3442431269. Portanto R$ 17,07 não é o resultado esperado da implementação com os dois ajustes aprovados.

Esses números foram recalculados para documentação com aritmética decimal de alta precisão. São exemplos históricos para testes; não são avaliação atual ou recomendação de investimento.

## Validações técnicas recomendadas

- Impedir divisão por zero ou quantidade de ações considerada menor ou igual a zero.
- Exigir dados essenciais e unidades coerentes.
- Ausência de margem impede apresentar preço teto definitivo, mas não precisa impedir a exibição de um valor estimado calculável com as demais entradas.
- Não produzir perpetuidade válida quando `r <= gInf`; pedir correção explícita.
- Não bloquear payout acima de 100% ou crescimento negativo apenas por serem incomuns; identificar o efeito e permitir a premissa válida.
- Não apresentar um valuation negativo ou zero como preço teto utilizável sem tratamento explícito do estado. Uma política detalhada para casos economicamente não interpretáveis ainda não foi definida; documentar a escolha técnica e não substituir por zero silenciosamente.
- Definir limites claros para margem e entradas não finitas, preservando seu significado percentual.
