# Plano de integração Bolsai e CVM

Data: 03/11/2026. Status: aprovado pelo usuário com “pode começar” e implementado, com cobertura verificada e limitações em [08-implementacao.md](08-implementacao.md). O texto abaixo preserva o plano aprovado.

## Resultado esperado

Selecionar uma ação brasileira e receber cotação, histórico de lucro líquido anual consolidado total, quantidade total de ações excluindo tesouraria e sugestões editáveis de ROE/ROI e payout. Guardar no banco somente dados das empresas consultadas, observações necessárias à rastreabilidade e análises salvas. Os arquivos completos da CVM serão temporários.

Manter aplicações no Windows, PostgreSQL no Docker, interface e modelo de três projeções e perpetuidade. Não usar IA para interpretar tabelas estruturadas. Nenhuma assinatura paga é necessária para as funções previstas; dados sem cobertura ficam pendentes e editáveis.

## Decisões propostas para aprovação

| Informação | Fonte principal | Regra |
| --- | --- | --- |
| Busca de ticker e cotação | brapi Free | Manter o fluxo existente, token somente no servidor, data/hora real e cache de cotação |
| Identidade da empresa | Bolsai Free | Consultar diretamente o ticker para obter CNPJ e código CVM; validar antes de associar balanços |
| Lucro líquido histórico | CVM | Exercícios anuais, consolidado total incluindo não controladores, com moeda e escala validadas |
| Ações consideradas | Capital CVM validado | Emitidas de todas as classes menos tesouraria, na mesma data e unidade |
| Capital não reconciliado | Entrada manual com fonte | Informar diretamente ações excluindo tesouraria; não assumir tesouraria zero |
| ROE/ROI e payout | Bolsai Free | Usar os indicadores calculados pelo provedor como sugestões editáveis, registrando período e critério |

Para os indicadores, consultar `reference_date` do exercício usado na análise e conferir a data efetivamente retornada. Se não houver indicador para esse período, manter pendência e edição manual. Não substituir silenciosamente por outro trimestre. Usar o valor do provedor, sem média automática: nenhuma janela de média foi escolhida.

Manter o ROE como significado do campo atualmente denominado ROI na interface. Não mapear para ROIC ou outro indicador. Preservar a fórmula `(1 - payout) * ROE` e os ajustes manuais por ano.

## Evidências e limitações já conhecidas

- Testes autenticados confirmaram acesso Free a identidade, cotação e fundamentos de empresas selecionadas. O parâmetro de data funcionou para Bradesco em 2021, 2024 e 2025 e WEG em 2025. Isso não comprova cobertura de todas as ações ou exercícios.
- Histórico dedicado de fundamentos, demonstrações financeiras, histórico de preços e dividendos retornaram bloqueio Pro; não integrar esses endpoints.
- O lucro de Bradesco em 2025 na Bolsai corresponde à controladora, enquanto o requisito é o consolidado total. Não usar `net_income` como substituto automático do lucro CVM.
- No Bradesco, `shares_outstanding` da Bolsai incluiu tesouraria. Não tratar o nome do campo como garantia do critério nem usá-lo diretamente como denominador.
- Preço e ações não mudaram quando foi alterada a data do fundamento. Não atribuir a eles automaticamente a data contábil solicitada.
- A busca por nome de empresa não respondeu à pesquisa pelo ticker e a lista de ativos incluiu BDRs no filtro testado. Por isso a busca continua na brapi, com identificação direta do ticker na Bolsai.
- O importador CVM atual só atende perfis conhecidos. Vale e Itaú ainda têm unidade de capital pendente. Novos identificadores não autorizam aplicar o perfil contábil do Bradesco a outro emissor.
- Os seis ZIPs locais medidos somam 66.743.257 bytes, cerca de 67 MB. São arquivos compartilhados entre empresas, não 67 MB por ação. Esse número não inclui banco, Docker ou aplicação.

As evidências e fontes estão em [04-dados-e-fontes.md](04-dados-e-fontes.md). Não é necessário repetir chamadas externas para aprovar este plano.

## Experiência ao selecionar uma ação

1. Consultar o banco e exibir imediatamente os dados já salvos, com indicação de período e de atualização quando aplicável.
2. Para um ticker novo, cadastrar somente esse ativo, resolver a identidade e iniciar a coleta. Mostrar carregamento nos campos ainda ausentes; não bloquear toda a navegação.
3. Consultar cotação e indicadores de forma independente. Uma falha da Bolsai não deve apagar a cotação ou o lucro CVM.
4. Importar fundamentos CVM quando a empresa ainda não tiver dados ou a atualização estiver vencida.
5. Mostrar o progresso e os resultados parciais por fonte. Se o usuário trocar de ticker, os resultados pertencem à empresa original e não podem preencher a nova tela.
6. Persistir os dados validados e liberar os arquivos temporários. Edições do usuário feitas durante a coleta prevalecem no cenário de trabalho.

Com dados salvos, abrir novamente a ação não exige baixar imediatamente os arquivos da CVM. Para uma empresa nova ou atualização necessária, pode haver novo download. O tempo da primeira consulta depende de rede e leitura dos arquivos; não há promessa de resposta instantânea.

## Etapa 1 — Contratos e preservação de análises

Alterar contratos compartilhados, validações HTTP, motor e persistência para distinguir ações emitidas, tesouraria e quantidade efetivamente usada no cálculo.

- Adicionar uma observação explícita da quantidade de ações excluindo tesouraria, com fonte, data, unidade e método de obtenção. Não reutilizar `issued` com outro significado.
- Guardar os valores brutos de emitidas e tesouraria quando disponíveis. Calcular o líquido apenas com mesma empresa, mesma data, mesmo conjunto de classes e unidades reconciliadas.
- Quando a fonte ou o usuário fornecer o líquido diretamente, registrá-lo como tal e não descontar tesouraria novamente.
- Introduzir identificação explícita da nova regra nos snapshots/modelos. Snapshots antigos sem essa identificação continuam no cálculo anterior, inclusive após reabrir ou duplicar para reprodução.
- Aplicar a regra nova em análises novas ou criadas explicitamente com dados atuais; não converter silenciosamente uma análise histórica.
- Preservar os 10% fixos no desconto do terminal do modo planilha, as três projeções e os campos independentes de lucro e crescimento.

Na interface, o campo passa a indicar “Ações excluindo tesouraria”, editável diretamente. Os dois quadros usam a mesma quantidade líquida; market cap é calculado com cotação multiplicada por essa quantidade, com o critério identificado. Os dados brutos ficam registrados, sem reintroduzir um campo obrigatório separado de tesouraria na tela principal.

## Etapa 2 — Adaptador Bolsai

Criar um provedor no recurso `market-data` da API, usando `BOLSAI_API_KEY` do `.env` somente no servidor.

- Usar `/companies/{ticker}` para identidade e `/fundamentals/{ticker}?reference_date=...` para indicadores.
- Conferir ticker, CNPJ, código CVM, data, formatos e valores. Associar ON e PN à mesma empresa sem confundir as classes.
- Atualizar corretamente o vínculo de um cadastro local anteriormente sem identidade; a persistência atual usa inserção sem atualizar conflitos e precisará ser adaptada.
- Converter percentuais para frações usadas pelo motor; preservar negativos e payout acima de 100% quando válidos, com os avisos existentes.
- Manter a metodologia do provedor no registro dos indicadores. Não exigir igualdade com o ROE ou payout do RI.
- Cachear indicadores/identidade no banco e deduplicar consultas simultâneas. Proposta: indicadores com validade de 24 horas; identidade já validada é reutilizada e só é revalidada diante de conflito ou atualização explícita.
- Tratar autenticação inválida, HTTP 403, limite 429, indisponibilidade e campos nulos sem transformar ausência em zero. Evitar tentativas repetidas automáticas após limite ou erro de autenticação.
- Respeitar o limite Free observado de 200 consultas/dia, registrar o saldo quando fornecido e preservar o último dado válido quando não houver cota.

Não usar a Bolsai automaticamente como substituta da cotação brapi nesta entrega. Sem token brapi ou sem cobertura, informar a pendência e manter o ajuste manual existente.

## Etapa 3 — Importação CVM por empresa

Ampliar a resolução contábil para além dos quatro emissores atuais, preservando os perfis já validados.

- Filtrar por CNPJ e código CVM, demonstração consolidada, exercício encerrado e data de divulgação.
- Resolver a conta de lucro consolidado total pelo esquema aplicável e descrição, com validações. Não escolher automaticamente a primeira conta contendo “lucro” e não fixar `3.11` para todos os emissores.
- Validar moeda, escala, versão e reapresentações. Usar o documento mais recente disponível sem regredir em falhas parciais.
- Manter a janela inicial existente desde 2021, configurável por `CVM_FIRST_YEAR`, sem ampliá-la silenciosamente. Identificar exercícios não cobertos, inclusive calendários fiscais que o importador não suporte.
- Ler as tabelas estruturadas dentro do ZIP e persistir somente linhas necessárias às empresas solicitadas. Não espelhar a base inteira da CVM no PostgreSQL.
- Deduplicar fundamentos por empresa, permitindo reutilização por ON e PN. A cotação permanece específica do ticker.

Para capital, validar dicionários e unidades da composição DFP e das fontes estruturadas CVM de capital/FRE antes de adotar novos emissores. A referência de capital é independente da referência do lucro anual. Verificar eventos posteriores ao balanço, como aumentos, cancelamentos e recompras; um capital anual antigo não será apresentado como atual.

Se a fonte estruturada não permitir validar o capital mais recente ou uma unidade, deixar a quantidade pendente e aceitar entrada líquida manual com fonte e data. Não implementar extração genérica de PDFs/RI nesta entrega. A quantidade automática de Vale/Itaú só será liberada quando a reconciliação passar.

## Etapa 4 — Arquivos temporários e espaço

Substituir o cache permanente de ZIPs por diretórios temporários próprios da aplicação, no Windows, dentro de `.cache/cvm-tmp` na raiz do projeto.

1. Criar um diretório identificado por execução e baixar um lote anual por vez, evitando manter todos os anos no disco simultaneamente.
2. Ler diretamente o ZIP, conservar em memória apenas os registros necessários e persistir o resultado validado.
3. Fechar streams e handles e apagar os arquivos daquela execução, inclusive em erro ou cancelamento.
4. Compartilhar downloads em uso entre consultas quando possível. A remoção só ocorre quando o último consumidor liberar o arquivo; bloquear concorrência excessiva.
5. Recuperar resíduos após interrupção abrupta na próxima inicialização. Remover apenas diretórios temporários comprovadamente pertencentes à aplicação e sem execução ativa.

Aplicar limite de download durante a transferência, com interrupção efetiva ao excedê-lo; o código atual só verifica o tamanho depois de carregar o corpo inteiro. Manter timeout e um orçamento máximo de arquivos temporários, sem extração permanente de CSVs.

Os seis ZIPs antigos de `.cache/cvm` serão removidos na migração dessa política, após verificar os caminhos absolutos e confirmar que não há importação ativa. Essa limpeza afeta somente o cache CVM; banco, análises, credenciais e referências são preservados. Nenhum arquivo será apagado durante a aprovação deste plano.

Após uma importação concluída, deve haver zero ZIPs temporários remanescentes. Durante a coleta haverá uso temporário de disco; o espaço total do sistema inclui PostgreSQL e Docker. O banco continuará crescendo com empresas, versões e análises efetivamente utilizadas. Evitar duplicar observações ou cotações idênticas em consultas repetidas. Não excluir histórico financeiro ou análises salvas para reduzir espaço.

## Etapa 5 — Atualização sem travar a tela

- Separar leitura dos dados locais de coleta externa no serviço e nos endpoints da API.
- Executar importações no processo local da API, com estado de execução no PostgreSQL e deduplicação por empresa. Não adicionar serviço de filas ou container.
- A tela acompanha o estado por consultas enquanto a importação estiver ativa e interrompe esse acompanhamento ao trocar de ação ou encerrar a execução.
- Marcar execuções interrompidas após reinício para permitir nova tentativa; não depender de uma promessa em memória para recuperar o estado.
- Manter cache de cotação de 30 minutos e propor verificação de fundamentos a cada 24 horas de uso. Uma consulta dentro dessa validade reutiliza o banco, mesmo que o ZIP já tenha sido apagado.
- O botão de atualização força a tentativa, respeitando limites do provedor. Atualizações não sobrescrevem ajustes manuais nem snapshots.

Essa frequência de 24 horas é uma proposta conservadora que pode gerar novos downloads diários ao usar o sistema. Não haverá atualização com o PC desligado ou pré-importação de todas as empresas. Não acrescentar integração de calendário de pregão nesta entrega; manter explícita a idade real da cotação.

## Etapa 6 — Verificação e entrega

### Cálculo e compatibilidade

- Comprovar `emitidas - tesouraria`, sem dupla subtração quando já houver quantidade líquida.
- Rejeitar unidades incompatíveis, tesouraria desconhecida na derivação, datas misturadas e denominador inválido.
- Demonstrar o lucro consolidado total do Bradesco em 2025 de R$ 23.924.636.000, sem substituição pelo lucro da controladora da Bolsai.
- Reabrir snapshots antigos com os mesmos valores e resultados; salvar e reabrir uma análise nova com a regra líquida.
- Conferir preços por ação e market caps com a mesma quantidade, mantendo as demais fórmulas da planilha.

### Fontes e falhas

- Validar Bradesco, Petrobras e ao menos um emissor novo, como WEG, contra dados reais da CVM e fontes oficiais de capital. Documentar separadamente lucro, capital e indicadores que passaram.
- Testar reapresentações, exercício ausente, resultado negativo, indicador nulo, 401/403/429, timeout e indisponibilidade parcial.
- Confirmar cobertura parcial honesta: um ticker encontrado pode continuar com capital ou lucro pendente, sem preço calculado a partir de dados essenciais ausentes.

### Armazenamento e interface

- Testar importações simultâneas sem exclusão de arquivo em uso e sem transferir dados entre tickers.
- Confirmar limpeza após sucesso, erro, cancelamento e reinício, incluindo remoção restrita do cache antigo.
- Medir pico de disco temporário, memória, tempo de importação e tamanho de banco antes/depois em cenário isolado. Relatar medições, sem prometer limites com base apenas nos 67 MB atuais.
- No navegador, verificar ação nova, ação já importada, troca durante coleta, edição durante atualização, ajuste manual, salvamento e reabertura.
- Confirmar que a chave não aparece no navegador, nos logs ou nos artefatos de teste.

Executar tipos/fronteiras, testes relevantes, banco descartável, testes de navegador e build. O build web padrão com Turbopack tem uma falha previamente registrada; se persistir, relatar e validar o build webpack existente sem afirmar que ambos passaram. Não criar dados de teste no banco de uso.

Atualizar documentação de configuração, fontes, limites e comandos realmente executados. Informar cobertura comprovada, pendências e tamanho observado. Não fazer commit, push ou rebase.

## Critérios para considerar a entrega concluída

- brapi e Bolsai funcionam em conjunto sem endpoints Pro obrigatórios.
- Pelo menos um emissor novo além dos perfis existentes foi reconciliado; a lista de cobertura validada acompanha a entrega.
- Lucro consolidado total e ações excluindo tesouraria respeitam fonte, unidade, data e critério; dados não validados permanecem pendentes.
- ROE e payout preenchidos pela Bolsai são editáveis e ajustes persistem.
- Trocar de ação mantém a navegação utilizável e preserva edições.
- Não há ZIPs permanentes após coleta finalizada; não há descarte de arquivos em uso.
- Análises antigas continuam reproduzíveis e as novas usam ações líquidas.
- Verificações executadas e falhas restantes são relatadas com evidências.

## Escopo da aprovação

Aprovar este plano autoriza implementar as etapas acima, incluindo migrações compatíveis, testes isolados e limpeza restrita do cache CVM antigo durante a mudança da política de armazenamento. Não autoriza API paga, extração genérica por IA, novos tipos de ativo, alterações adicionais nas fórmulas, publicação, commit, push ou rebase.

O usuário aprovou a execução após a preparação deste plano. A implementação, os testes e a limpeza restrita do cache foram realizados; consulte 08-implementacao.md para distinguir resultados comprovados de cobertura não testada.
