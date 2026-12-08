# Escopo confirmado da primeira iteração

## Lançamentos e patrimônio observado: decisão vigente em 06/11/2026

O usuário autorizou estender a carteira existente com lançamentos e gráficos, preservando o valuation. Esta seção substitui as exclusões anteriores de operações e evolução da carteira apenas nos limites abaixo; as seções seguintes preservam as decisões anteriores.

- Manter Adicionar posição como entrada para o modal Adicionar lançamento. Permitir compra/venda, tipo de ativo, seleção do ativo, data, quantidade, preço unitário, outros custos opcionais e total calculado. Ações, FIIs e ETFs mantêm quantidade inteira; Tesouro mantém frações de até duas casas.
- Compras somam quantidade e custo bruto mais custos informados, recalculando o preço médio ponderado. Vendas reduzem quantidade e custo na mesma proporção, mantendo o preço médio das unidades restantes. O valor líquido de venda deduz custos informados; ele não muda o custo médio remanescente.
- Permitir editar, excluir e registrar lançamentos retroativos, recalculando toda a sequência por data e ordem estável no mesmo dia. Rejeitar qualquer mudança que gere quantidade negativa na própria operação ou em uma posterior. Não usar a quantidade atual isoladamente para validar uma operação retroativa.
- Migrar posições anteriores para saldos iniciais explícitos com quantidade e preço médio preservados e data do dia da migração em America/Manaus. Não inventar datas de compra ou lançamentos de aporte. Permitir corrigir data, quantidade e custo inicial, revalidando os lançamentos seguintes. Rejeitar operações anteriores ao saldo inicial até que o usuário corrija sua data.
- Em renda fixa privada, registrar aporte/resgate em reais. Capital aplicado e saldo atual manual são independentes. O resgate exige saldo anterior informado e baixa o custo pela proporção `valor resgatado / saldo anterior`; não deduzir o valor nominal resgatado diretamente do custo. Uma movimentação deixa o saldo atual pendente até nova informação manual.
- Na página Carteira, mostrar patrimônio total, destaques por variação sobre o custo das posições abertas, contagem de posições no lucro, evolução observada e distribuição, mantendo as seções por tipo. Posições sem preço/saldo continuam pendentes e não viram zero.
- Em `/lancamentos`, mostrar consolidação mensal ou anual de compras/aportes e vendas/resgates e histórico com busca por ativo, filtros, edição e exclusão. Saldos iniciais ficam identificados à parte e não compõem aportes. Períodos: 3, 6 e 12 meses, 2 anos e todo o histórico; filtro por tipo e, na lista, por operação. Sem intervalo personalizado ou card de oportunidades.

A evolução do patrimônio usa observações locais: guardar a última captura de cada dia em America/Manaus ao abrir ou atualizar a aplicação, conservando datas de preço/saldo de cada fonte. O gráfico mensal usa a última observação disponível em cada mês. Não criar observações para dias em que a aplicação não foi usada, interpolar lacunas ou comprar histórico de preços para reconstruí-las. Correções retroativas alteram posições e fluxos, mas observações de dias anteriores permanecem como foram capturadas.

Diferença sobre o custo, evolução observada e fluxos de aportes são medidas distintas. A extensão não acrescenta retorno total, TWR, lucro realizado, proventos, tributação, corretoras, envio de ordens, importação de extratos ou coleta com a aplicação fechada. Novos modelos e snapshots de valuation continuam exclusivos de ações; observações de patrimônio são outro domínio.

## Ampliação da carteira em 06/11/2026

Pedido posterior do usuário: permitir outros tipos de ativos de maneira básica, usando ticker/identificação e preço de API, com seções separadas. Ações, FIIs, ETFs e Tesouro Direto passam a integrar a carteira. Para renda fixa privada, o usuário escolheu cadastro manual. Esta decisão substitui a exclusão dessas classes na carteira descrita abaixo; não altera o valuation de ações.

- Ações, FIIs e ETFs: busca por ticker e tipo do provedor, quantidade inteira, preço médio, cotação datada e valores da posição.
- Tesouro Direto: nome/tipo e vencimento identificam cada título; seleção pela API, quantidade fracionária com até duas casas, preço médio por título e PU diário de resgate.
- Renda fixa privada: nome, valor aplicado, saldo atual manual com data e vencimento opcional. Sem saldo, o valor atual fica pendente. Não estimar rendimento ou apresentar saldo manual como preço de mercado.
- Seções por tipo com subtotais e resumo geral. Dados ausentes impedem total completo, preservando subtotal conhecido.
- Cadastro, edição e remoção; posições e análises anteriores devem ser preservadas. Valuation permanece disponível apenas em ações.
- Sem novos planos pagos, importação de extratos, tributação, proventos, operações completas ou rentabilidade histórica.

## Objetivo

Permitir que o usuário escolha uma ação brasileira e encontre os dados necessários para analisar seu preço pelo modelo da planilha, evitando buscas e digitação repetitivas. Os dados históricos devem ser preenchidos automaticamente quando houver fonte confiável, com edição manual disponível para exceções.

O sistema será pessoal, local e usado no PC pelo navegador. Não há requisito de acesso pelo celular, hospedagem pública ou múltiplos usuários nesta iteração.

## Valuation

Entregar:

- Seleção de ações brasileiras por ticker, incluindo ações que não estejam na carteira.
- Identificação da empresa e da classe da ação analisada.
- Cotação com fonte e horário; atraso de aproximadamente 30 minutos foi aceito.
- Lucro líquido de cada exercício anual disponível na fonte integrada. Não presumir histórico completo antes de validar a cobertura.
- Último exercício anual encerrado e efetivamente divulgado como base padrão. Permitir escolher outra base anual ou informar um lucro ajustado, preservando a identificação do ajuste.
- Quantidade total de ações de todas as classes, excluindo tesouraria, com data de referência e critério identificados. Não confundir com free float.
- Payout e ROE/ROI editáveis, aceitando indicadores calculados pelo provedor com fonte, período e critério identificados, conforme decisão posterior de 03/11/2026. Não há janela de média definida.
- Taxa de crescimento calculada por `(1 - payout) * ROE`.
- Três anos de projeção e valor terminal por perpetuidade.
- Taxa de desconto e crescimento perpétuo editáveis.
- Valor estimado da empresa, valor estimado por ação e indicador percentual definido pelo usuário.
- Margem de segurança escolhida por análise e preço teto resultante.
- Salvamento de análises com dados, fontes e premissas utilizados; possibilidade de manter análises diferentes da mesma ação.
- Atualização dos dados de trabalho sem alterar análises já salvas.

O preenchimento automático é o objetivo. A possibilidade de entrada manual não autoriza entregar somente uma calculadora com todos os dados digitados pelo usuário.

## Carteira básica

Cada posição terá ticker, quantidade e preço médio. Exibir:

- Valor investido: quantidade multiplicada pelo preço médio informado.
- Valor atual: quantidade multiplicada pela cotação disponível.
- Diferença em reais e percentual entre valor atual e valor investido.
- Totais da carteira, respeitando dados ausentes ou cotações antigas.

Essa diferença não representa rentabilidade histórica total: não inclui dividendos, fluxos de caixa, taxas ou impostos não informados. Não rotular como retorno anual, TWR ou rentabilidade total.

O cadastro inicial de quantidade e preço médio é manual. Importação de extratos e integração com corretoras não foram aprovadas para esta etapa.

## Dados, revisões e ajustes

- Priorizar fontes gratuitas. Uma API paga pode ser reconsiderada se houver lacuna concreta, mas não contratar ou exigir assinatura sem decisão posterior.
- Permitir ajustar valores, registrando quais são manuais e de onde vieram.
- Usar o valor oficial mais recente nos dados de trabalho, identificando reapresentações.
- Preservar os valores usados em análises anteriores.
- Permitir preenchimento manual quando um dado estiver ausente ou não puder ser reconciliado.
- Mostrar período contábil, critério do indicador, unidade e atualização.

## Fora da primeira iteração

- FIIs, ETFs, BDRs, exterior, dólar, Tesouro Direto, renda fixa e criptomoedas.
- Valuation por FCFE/FCFF, desconto de dividendos ou novos métodos além do modelo acordado.
- Gráficos de rentabilidade histórica e controle de proventos recebidos/a receber.
- Livro completo de operações, tributação, apuração de IR, corretoras e envio de ordens.
- Tempo real, estratégias intradiárias ou atualização com o computador desligado.
- SaaS, contas de terceiros, autenticação multiusuário, deploy público e aplicação em containers.
- Reprodução integral da interface ou das funcionalidades do Investidor10.

## Limites de interpretação

A referência visual mostra cinco anos futuros, mas o cálculo aprovado mantém três. Ela não aprova novos cálculos ou um horizonte maior.

O modelo é uma projeção simplificada de lucros descontados, não uma demonstração de fluxo de caixa livre. Não comunicar o indicador percentual como probabilidade de segurança ou probabilidade de valorização.
