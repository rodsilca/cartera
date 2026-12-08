# Plano recomendado e critérios de aceite

## Estado atual

Esta seção registra o estado do handoff anterior à implementação. O usuário autorizou posteriormente a primeira iteração; consulte [implementação e evidências](08-implementacao.md) para o estado atual. Os parágrafos históricos abaixo não descrevem a entrega implementada.

O repositório estava vazio antes da documentação. Nenhum aplicativo, configuração Docker, esquema de banco ou importador foi criado. Não foram instaladas dependências, iniciados serviços, executadas migrações ou rodados testes da aplicação.

Os arquivos de referência e os cálculos numéricos dos documentos foram conferidos durante a preparação deste handoff. Isso não equivale a validar a futura aplicação.

## Sequência recomendada para o agente implementador

Executar somente depois de um novo pedido do usuário para implementar. As etapas abaixo organizam o trabalho; não são uma autorização para iniciá-lo nesta entrega.

1. Ler todos os documentos, inspecionar o estado atual do repositório e preservar eventuais alterações posteriores.
2. Verificar Node.js, gerenciador de pacotes, Docker/Compose e engine; escolher e fixar versões estáveis compatíveis.
3. Criar a base Next.js/TypeScript, estilos e PostgreSQL via Compose. Somente o banco deve ser containerizado.
4. Criar persistência e migrações para dados financeiros, proveniência, carteira e análises, sem apagar dados existentes.
5. Implementar e validar o motor de cálculo isolado, usando os casos documentados.
6. Fazer uma integração vertical real para Bradesco: cotação, lucros anuais, capital e dados de entrada disponíveis. Identificar lacunas de ROE/payout e ajustes manuais.
7. Expandir os adaptadores para outras ações brasileiras, sem generalizar indevidamente as contas específicas de bancos.
8. Construir o dashboard da referência, com edição de premissas, resultados e salvamento.
9. Entregar carteira básica, atualizações e reabertura de análises preservadas.
10. Executar validações pertinentes, revisar visualmente, documentar instalação/execução e relatar lacunas reais.

Não finalizar em um mockup com dados fixos. Uma fixture pode ajudar o desenvolvimento, desde que esteja claramente identificada e separada dos dados reais.

## Cálculos

- Reproduzir os resultados de alta precisão do caso em `03-modelo-de-valuation.md`, com tolerância explícita coerente com a precisão adotada.
- Confirmar crescimento arredondado como a planilha, três projeções e perpetuidade.
- Confirmar que mudar a taxa de desconto afeta também o terminal; nenhum 10% fixo deve permanecer.
- Confirmar tesouraria excluída e identificação das classes abrangidas.
- Confirmar que o indicador divide pelo valor estimado, inclusive em resultados negativos.
- Confirmar que preço teto usa a margem da análise e não altera o valor estimado ou a fórmula do indicador.
- Cobrir entradas ausentes, denominador zero, crescimento negativo e `r <= gInf`.

Testes numéricos são necessários porque há diferenças intencionais em relação à planilha e risco de substituir inadvertidamente a fórmula pedida. Ferramentas sugeridas na conversa: Vitest para o cálculo e Playwright para o fluxo principal; essas ferramentas ainda não foram instaladas ou fixadas como dependências.

## Dados

- Conferir os cinco lucros da planilha contra as fontes indicadas, respeitando R$ mil versus reais.
- Identificar 2022 original e reapresentado como versões distintas; não declarar o histórico original como a série mais recente.
- Validar mapeamento entre empresa, código CVM e ticker/classe.
- Garantir que lucros anuais, indicadores e capital tragam seus próprios períodos.
- Verificar pelo menos um caso real fora de Bradesco antes de afirmar suporte genérico. A escolha desse caso é uma decisão de teste, não uma nova recomendação de investimento.
- Não tratar falha de rede, campo ausente ou cotação antiga como valor zero.
- Validar que credenciais não chegam ao navegador e que chamadas respeitam limites do provedor.
- Explicitar o que é automático, manual ou ainda não coberto. Não alegar uma integração completa apenas com base em documentação do provedor.

## Persistência e fluxo principal

- Cadastrar uma posição e conferir quantidade × preço médio e quantidade × cotação.
- Criar uma análise, informar margem, salvar, fechar e reabrir com os mesmos dados e resultados.
- Salvar outra análise da mesma ação sem destruir a anterior.
- Atualizar a cotação/fundamento de trabalho e comprovar que a análise anterior não foi modificada.
- Registrar correção manual com fonte e preservar o dado oficial de origem.
- Reiniciar a aplicação e o container sem perder carteira ou análises.
- Verificar migrações em banco novo e existente, conforme o estágio de desenvolvimento.

## Interface

- Comparar o dashboard com `docs/references/valuation-layout-reference.png`.
- Conferir divisão esquerda/direita, três projeções, perpetuidade e campos editáveis.
- Verificar formato pt-BR, números alinhados, negativos e percentuais.
- Confirmar estados de carregamento, erro, ausência, desatualização e salvamento.
- Testar teclado e larguras de notebook/desktop; nenhum campo deve ficar encoberto.
- Não rotular a diferença simples da carteira como rentabilidade histórica total.

## Entrega futura

Documentar comandos realmente existentes e testados para instalar, configurar o ambiente, iniciar PostgreSQL, migrar o banco, executar aplicação e rodar verificações. Um atalho de abertura pode ser implementado quando o mecanismo estiver definido e validado.

Relatar o que mudou, o que foi testado e limitações restantes. Se uma verificação não rodar por bloqueio do ambiente, informar exatamente qual e por quê. Não fazer commit, push ou rebase.
