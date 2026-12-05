import json
F = {
 'F1': 'Módulo VI · Contrato de Empreitada de Obras Públicas (Eng. Manda Satshishinga, 26 a 30 Out. 2026)',
 'F2': 'Seminário Fiscalização de EOP e Gestão de Projectos/Contratos (Aldmiro Matoso e Joelson de Matos, ENAPP, Out. 2026)',
 'F2T': 'Trabalho de avaliação do Módulo VI · Fiscalização de EOP (Nov. 2026)',
 'F3': 'Pós-Graduação · Módulo Execução dos Contratos Públicos',
 'F4': 'Pós-Graduação · Módulo VII, Mecanismos de Resolução de Litígios (Osvaldo Calupeteca)',
}
C = []
def c(dip, art, fonte, *texto): C.append({'dip': dip, 'art': art, 'fonte': fonte, 'texto': list(texto)})
L = lambda n: 's1-%d' % n          # LCP
U = lambda n: 's2-%d' % n          # Regulamento da UCP
CP = lambda n: 's2-%d' % n         # códigos (CPA, CPCA)

# ---------------- LCP: formação ----------------
c('inc-lcp', L(8), 'F1',
  'O formador usou este artigo, em especial o n.º 2 (conflito de interesses), para defender que o Gestor de Projecto não deve integrar a Comissão de Avaliação: quem prepara e integra as peças não deve depois avaliar as propostas.',
  'A alternativa apresentada é o Gestor apoiar a Comissão como perito, sem direito a voto (art. 43.º, n.º 6).',
  'Atenção: o art. 21.º, n.º 2, do Decreto Presidencial n.º 88/18 (Regulamento da UCP) admite que o Gestor seja membro da Comissão. A posição da formação é uma recomendação de boa prática pela imparcialidade, não uma proibição legal.')
c('inc-lcp', L(13), 'F1',
  'O cadastro de fornecedores foi tratado como um activo de informação da organização. No Concurso Limitado por Convite, a escolha das entidades a convidar pode apoiar-se no cadastro ou no conhecimento da aptidão e credibilidade dos fornecedores.',
  'Daí a recomendação: guardar o histórico de desempenho de empreiteiros, projectistas e fiscais (qualidade, prazos, liquidação) para fundamentar os convites seguintes.')
c('inc-lcp', L(32), 'F1',
  'No controlo integrado de mudanças durante a execução, qualquer pedido de alteração deve ser avaliado face à decisão de contratar e aos despachos que a acompanham. Se o pedido não tem relação com o objecto decidido, não é uma mudança deste projecto e deve ser recusado ou tratado noutro procedimento.')
c('inc-lcp', L(33), 'F1',
  'A escolha do procedimento cabe ao órgão competente para a decisão de contratar. Na formação foi sublinhado que o Gestor de Projecto não pode escolher o procedimento nem aprovar as peças sem mandato formal; o seu papel é preparar e propor.')
c('inc-lcp', L(34), 'F1',
  'A delegação de competências foi apresentada como a via para dar autoridade legítima ao Gestor de Projecto, que na prática tem muita responsabilidade e pouco poder formal.',
  'Conteúdo mínimo sugerido para o despacho de designação: âmbito (procedimento e peças que integra); poderes delegados (requerer contributos às áreas e fixar prazos internos); limites (não aprova as peças, não nomeia a Comissão, não decide a adjudicação); prazos e reporte, com o dever de informar por escrito o delegante (n.º 3); independência face à Comissão.',
  'Limite: a delegação não pode ultrapassar o que o art. 44.º, n.º 2, reserva.')
c('inc-lcp', L(42), 'F1',
  'Boa prática defendida: a nomeação da Comissão de Avaliação e a aprovação das peças devem ficar com o órgão decisor. Delegar é possível, mas aumenta o risco de contestação. O Gestor de Projecto deve ficar fora da Comissão, pela imparcialidade (arts. 8.º e 43.º).')
c('inc-lcp', L(43), 'F1',
  'O n.º 6 é a solução apontada para aproveitar o conhecimento técnico do Gestor de Projecto na avaliação sem lhe dar voto: designá-lo como perito de apoio à Comissão.',
  'O argumento é que o Gestor conhece melhor do que qualquer membro da UCP ou da Comissão o escopo, o prazo, o custo e os riscos da obra, porque acompanhou o planeamento.')
c('inc-lcp', L(44), 'F1',
  'Citado como limite à delegação (art. 34.º): as decisões referidas no n.º 1, alínea f), não podem ser delegadas na Comissão de Avaliação.')
c('inc-lcp', L(45), 'F1',
  'O n.º 4 foi destacado: as peças são aprovadas pelo órgão competente para a decisão de contratar. O Gestor de Projecto consolida o pacote das peças e propõe-no, mas não o aprova.',
  'Para o Gestor, as peças devem prever todo o trabalho necessário, incluindo relatórios, inspecções, reuniões e a propriedade dos materiais e dos direitos de autor. Teste prático sugerido: pôr-se no lugar dos concorrentes e ver se as peças são claras o bastante para propostas comparáveis.')
c('inc-lcp', L(49), 'F1',
  'O projecto de execução foi apresentado como o centro da empreitada: é nele que está a estrutura analítica do projecto (EAP/WBS), e é com base nele e no caderno de encargos que os concorrentes orçamentam.',
  'Peças escritas: memória descritiva, mapa de quantidades, programa de trabalhos. Peças desenhadas: plantas, alçados, cortes e pormenores construtivos. Os estudos e sondagens (n.º 4) fazem parte do mesmo conjunto.',
  'Os erros e omissões podem afectar qualquer destas peças, por isso convém revê-las antes de lançar o procedimento.')
c('inc-lcp', L(49), 'F2',
  'O seminário de fiscalização acrescentou às peças escritas as notas de cálculo, as especificações técnicas e os critérios ou métodos de medição. Sem método de medição definido, a fiscalização não tem base segura para verificar autos.')
c('inc-lcp', L(50), 'F2',
  'As especificações técnicas são a referência para aprovar materiais: o fiscal compara o material entregue em obra com o que as especificações exigem. Ver também os arts. 256.º e 262.º e o art. 270.º, alínea c).')
c('inc-lcp', L(52), 'F1',
  'Este artigo trata os erros e omissões detectados ainda na formação do contrato; o art. 195.º trata os da execução.',
  'Mensagem da formação: procurar os erros e omissões antes de transferir o risco para o empreiteiro. A contratação é um exercício de transferência de riscos entre comprador e vendedor, e um projecto mal revisto acaba por voltar ao Dono da Obra em trabalhos a mais, atrasos e litígios.')
c('inc-lcp', L(60), 'F1',
  'O programa de trabalhos entregue com a proposta foi ligado ao plano de gestão do cronograma. Datas-chave e prazos intermédios definidos aqui condicionam depois a estratégia de aquisições e o plano de trabalhos da execução (art. 249.º).')
c('inc-lcp', L(68), 'F1',
  'Sobre o critério de adjudicação (n.º 1) e o equivalente no convite (art. 136.º): os factores e subfactores devem ficar sempre claros para os concorrentes, porque são a base da avaliação.',
  'Fontes sugeridas para os critérios: o plano de gestão da empreitada (escopo, cronograma, requisitos, comunicações, riscos, recursos), o valor estimado do contrato, as lições aprendidas em obras semelhantes, o registo de riscos e o estudo de impacto ambiental.',
  'Exemplos de factores: capacidade técnica e volume, prazos de entrega, experiência, estabilidade financeira, capacidade em gestão de projecto e programas de transferência de conhecimento e formação.')

# ---------------- LCP: conteúdo do contrato ----------------
c('inc-lcp', L(108), 'F3',
  'Resumo da formação: o n.º 1 exige, sob pena de nulidade, a identificação das partes, o acto de adjudicação e de aprovação da minuta, o objecto, o preço, o prazo de execução das principais prestações e a referência à caução.',
  'Fazem sempre parte do contrato, mesmo sem redução a escrito, os esclarecimentos e rectificações ao caderno de encargos, o próprio caderno, a proposta adjudicada e os esclarecimentos sobre ela (n.º 2). Em divergência entre esses documentos vale a ordem do n.º 2 (n.º 5); entre eles e o clausulado, prevalecem eles (n.º 6).')

# ---------------- LCP: tipos de empreitada e projecto ----------------
c('inc-lcp', L(189), 'F1',
  'A escolha do tipo de empreitada é também uma escolha de repartição de riscos. No preço global o risco pesa sobretudo sobre o empreiteiro; na empreitada por percentagem pesa sobretudo sobre o Dono da Obra; a série de preços fica entre os dois.',
  'Foi também discutida a ligação ao ciclo de vida do projecto: escopo bem definido logo de início favorece o preço global; escopo incerto aproxima-se da série de preços ou da percentagem.')
c('inc-lcp', L(189), 'F2',
  'O seminário mencionou, além dos três modos legais, a Entrega Integrada de Projectos (IPD) como modelo de referência internacional.')
c('inc-lcp', L(192), 'F1',
  'Quando é o concorrente a apresentar o projecto base, muda quem responde pelos erros e omissões: ver o art. 196.º, n.º 1.')
c('inc-lcp', L(195), 'F1',
  'Distinção prática dada na formação: o erro é informação que existe mas está errada ou é contraditória (a planta indica 1,20 m e o corte indica 1,50 m para a mesma fundação). A omissão é falta da informação necessária para executar (a vala de cabos atravessa a fundação e nenhum desenho mostra a manga, a cota ou o reforço).',
  'O n.º 3 é decisivo: só há erro ou omissão se o autor do projecto o pudesse ter detectado com a diligência objectivamente exigível.',
  'Procedimento recomendado ao Gestor de Projecto: registar a ocorrência, pedir esclarecimento formal ao projectista, avaliar o impacto no custo e no prazo e obter a revisão aprovada antes de autorizar os trabalhos afectados.',
  'Alerta: omitir trabalho do contrato com a intenção de o entregar a outro empreiteiro mais barato não é uma omissão genuína e gera litígio (ver também o art. 239.º, n.º 2).')
c('inc-lcp', L(195), 'F2',
  'O seminário de fiscalização relacionou este artigo com o tipo de empreitada (art. 189.º) e com o art. 52.º, lembrando que a verificação das peças do projecto pela fiscalização (erros de cálculo, colisões e sobreposições) é a forma de os apanhar cedo.')
c('inc-lcp', L(196), 'F1',
  'Quem paga o suprimento depende de quem é o autor do projecto: se é do empreiteiro ou de projectista por ele contratado, paga o empreiteiro (n.º 1); se é de projectista ao serviço do Dono da Obra, paga o Dono da Obra (n.º 2).',
  'A formação acrescentou que o tipo de empreitada, o método de entrega e o ciclo de vida do projecto influenciam este risco e devem ser pensados na preparação.')
c('inc-lcp', L(199), 'F3',
  'Condições resumidas na formação: espécie ou quantidade não prevista, destinada à mesma empreitada, tornada necessária por circunstância imprevista e não separável sem graves inconvenientes (ou estritamente necessária ao acabamento). Exige ordem escrita do Dono da Obra e adenda ao contrato (n.º 10), dentro do limite do n.º 3.')
c('inc-lcp', L(199), 'F1',
  'Na lógica de gestão de projecto, cada trabalho a mais é uma mudança e deve passar pelo controlo integrado de mudanças: pedido formal, avaliação dos impactos no prazo e no custo, decisão (aprovada, rejeitada ou adiada), formalização por adenda e actualização das linhas de base e das telas finais.',
  'Foi lembrado que o excesso de pedidos de mudança pode levar ao cancelamento do projecto e a um novo levantamento de requisitos.')
c('inc-lcp', L(205), 'F1',
  'As listas de preços unitários e, se possível, a composição dos preços ganham importância mais tarde: sem acesso à composição dos preços é difícil apurar trabalhos a mais, revisões ou um reequilíbrio. A recomendação foi incluir no caderno de encargos a obrigação de apresentar a composição dos preços dos itens mais relevantes.')
c('inc-lcp', L(210), 'F1',
  'Causas típicas de inutilização de trabalhos e retrabalho apontadas: alterações do escopo, mudanças das partes interessadas, condições do local diferentes do previsto, disputas sobre qualidade, ordens mal dadas pelo fiscal ou pelo Dono da Obra e falta de gestão de riscos.',
  'Prevenção: preparação adequada, pré-qualificação cuidada dos parceiros, padrões de qualidade claros, comunicação eficaz e formação contínua.')
c('inc-lcp', L(217), 'F3',
  'Destaque da formação: se o contrato for assinado mais de 180 dias depois da apresentação da proposta, por causa não imputável ao empreiteiro, este pode pedir a correcção do preço antes de assinar. Não sendo admitida, pode desistir da empreitada.')
c('inc-lcp', L(222), 'F1',
  'Na empreitada por percentagem o Dono da Obra paga o custo mais uma percentagem, por isso o plano de gestão dos recursos ganha peso: identificar recursos humanos, equipamentos e materiais, funções, organograma e plano de desmobilização. Os custos dos seguros também entram no custo reembolsável.')
c('inc-lcp', L(236), 'F1',
  'Tratado como resposta aos riscos puros (os seguráveis). O n.º 2 foi destacado: o Dono da Obra pode incluir no caderno de encargos cláusulas sobre seguros da execução da obra, além dos seguros obrigatórios do n.º 1. Foi também referido o seguro de responsabilidade civil profissional do empreiteiro.')
c('inc-lcp', L(239), 'F3',
  'Resumo: o empreiteiro não cede a posição sem autorização prévia do Dono da Obra, sob pena de rescisão; e o Dono da Obra não pode retirar trabalhos da empreitada para os dar a outro sem concordância do empreiteiro, sob pena de o empreiteiro poder rescindir.')

# ---------------- LCP: prazos, consignação e plano ----------------
c('inc-lcp', L(241), 'F2',
  'O prazo conta-se, em regra, da consignação. O seminário lembrou que é preciso salvaguardar as condições precedentes (entrada em vigor do contrato, visto, licenças) antes de começar a contar prazos.')
c('inc-lcp', L(241), 'F1',
  'A consignação foi tratada como eliminação do risco de atraso: o Dono da Obra deve dar a posse do local na data prevista. O auto de consignação deve descrever o estado do local, os acessos e a prontidão para começar a contagem do prazo. O Gestor de Projecto participa no auto.')
c('inc-lcp', L(244), 'F1',
  'Ligado à consignação: o atraso na entrega do local é risco do Dono da Obra e abre caminho a prorrogação do prazo e a compensação do empreiteiro, além da rescisão nos casos do n.º 1.')
c('inc-lcp', L(249), 'F1',
  'Diferença sublinhada: o cronograma apresenta prazos; o plano de trabalhos detalha os métodos e os recursos. Têm de estar alinhados para que os prazos sejam realistas face aos meios.',
  'Cada pacote da EAP/WBS deve ter data de conclusão. O plano de trabalhos aprovado passa a ser linha de base: serve a fiscalização (art. 270.º, alínea g)), os pagamentos, as prorrogações (arts. 241.º e 284.º), as suspensões (art. 280.º) e a liquidação da empreitada (art. 309.º).')
c('inc-lcp', L(249), 'F2',
  'A fiscalização verifica se os trabalhos seguem a ordem e os meios do plano, em conjunto com os arts. 250.º (modificação), 251.º (atraso) e 252.º (início dos trabalhos).')

# ---------------- LCP: materiais e fiscalização ----------------
c('inc-lcp', L(262), 'F2',
  'Cadeia de aprovação de materiais apresentada: especificações técnicas (art. 50.º), comprovação de qualidade pelo Laboratório de Engenharia de Angola ou entidade indicada (art. 256.º, n.º 2), aprovação nos termos deste artigo e competência da fiscalização (art. 270.º, alínea c)).',
  'Os defeitos de execução ligados a materiais remetem para o art. 290.º, n.º 4. O seminário apresentou o caso do Prédio 41 do Kinaxixi a propósito do papel do LEA.')
c('inc-lcp', L(262), 'F2T',
  'Questão colocada no trabalho de avaliação: o empreiteiro pode adquirir materiais sem a aprovação da fiscalização? A resposta deve partir deste artigo e dos arts. 256.º e 270.º, alínea c).')
c('inc-lcp', L(269), 'F1',
  'O n.º 5 (o fiscal não pode ser o projectista da obra) foi muito trabalhado. Riscos para o Dono da Obra se as funções se juntassem: esconder vícios do projecto, transferir erros para o empreiteiro, baixar a qualidade final e perder uma figura independente.',
  'Riscos para o empreiteiro: aceitar soluções erradas para evitar discussões com um fiscal que é também autor do projecto. E ainda menos inovação.')
c('inc-lcp', L(269), 'F2',
  'Definição dada no seminário: a fiscalização é o conjunto de actividades técnico-administrativas e contratuais que garante que a execução obedece às peças do procedimento, ao projecto, às especificações e ao contrato.',
  'O fiscal e o Gestor de Projecto ou de Contrato coexistem: o primeiro está nesta secção da LCP; o segundo nos arts. 3.º e 20.º a 23.º do Regulamento da UCP.')
c('inc-lcp', L(270), 'F2',
  'Áreas de controlo da fiscalização: qualidade (caderno de encargos, especificações, métodos construtivos, aprovação de materiais), custos (mapa de quantidades, autos de medição e facturas, conta-corrente, trabalhos a mais e a menos, revisões, multas), prazos (plano de trabalhos, previsões), riscos (segurança, saúde e ambiente) e administração (contrato, seguros, licenças, pagamentos).',
  'Sobre as medições (alínea h)): o fiscal deve certificar-se rigorosamente de que o empreiteiro não cobra o que não entregou, não executou ou não está especificado.')
c('inc-lcp', L(270), 'F2T',
  'Questão do trabalho de avaliação: se o auto incluir quantidades que não foram efectivamente executadas, deve o fiscal certificá-las? Ler com a alínea h) deste artigo e com o art. 294.º (erros de medição).')
c('inc-lcp', L(272), 'F2',
  'O n.º 2 explica porque tudo deve ser escrito: os actos da fiscalização só provam contra ou a favor do empreiteiro por documento escrito.',
  'Prática sugerida: por carta, os assuntos financeiros, administrativos, contratuais e de pagamentos; por correio electrónico ou plataforma, a partilha de desenhos, relatórios e actas; em obra, instruções sobre não conformidades e esclarecimentos.')
c('inc-lcp', L(272), 'F1',
  'Na gestão de reclamações foi usado o esquema contrato, direito, substanciação e gestão contratual: notificar dentro do prazo, cumprir forma e conteúdo, guardar cartas registadas, fotografias e custos incorridos. Falhar a notificação pode significar renunciar a um direito.')
c('inc-lcp', L(273), 'F1',
  'Prazos destacados: o empreiteiro reclama de uma ordem em 5 dias (n.º 1); o fiscal decide em 30 dias e o silêncio vale deferimento (n.º 3).',
  'Nota: os outros prazos de comunicação mostrados na formação (28, 42 e 84 dias) vieram dos contratos-tipo FIDIC, como referência internacional, e não da LCP.')
c('inc-lcp', L(274), 'F2',
  'Referido a propósito das comunicações em obra: para haver incumprimento de ordem, a ordem tem de ter sido dada por escrito. Daí a importância do registo formal das instruções.')
c('inc-lcp', L(294), 'F1',
  'Os erros de medição corrigem-se no auto seguinte quando há acordo. A formação ligou este artigo à gestão do escopo: medição clara no caderno de encargos e registo dos autos evitam discussões.')

# ---------------- LCP: equilíbrio financeiro ----------------
c('inc-lcp', L(288), 'F1',
  'Requisitos práticos do reequilíbrio apresentados (seguidos no PIIM): nota justificativa à Unidade Orçamental com as quantidades e a estrutura de preços detalhada; prova da variação de preços (facturas da data do contrato e facturas pró-forma actuais); análise da razoabilidade pela Unidade Orçamental, tendo em conta os adiantamentos já pagos.',
  'Só ficam sujeitos ao reequilíbrio os valores não executados e não pagos. A alteração do preço formaliza-se por adenda (foi citado o art. 5.º do Decreto Executivo n.º 167/20, de 27 de Maio).',
  'O que o reequilíbrio não é: não serve para corrigir quantidades numa empreitada por preço global, nem para corrigir erros do orçamento.',
  'Exemplo dado: um m³ de betão armado a 360 USD em 2020 passava a 414 USD em 2024, recalculado a partir da composição do preço. Sem acesso à composição dos preços este cálculo fica difícil.')
c('inc-lcp', L(288), 'F3',
  'Na formação de pós-graduação, o equilíbrio foi descrito como a equação económico-financeira inicial do contrato, que serve de referência para medir desequilíbrios. A reposição não pode deixar nenhuma das partes melhor do que estava, nem cobrir perdas que já eram do risco próprio do contrato.')
c('inc-lcp', L(289), 'F1',
  'A revisão de preços é obrigatória nas empreitadas, para o agravamento da mão-de-obra e dos materiais depois do primeiro ano. O regime vem do Decreto Presidencial n.º 282/21, de 1 de Dezembro (n.º 3).',
  'Diferença em relação ao art. 288.º: a revisão de preços é um mecanismo previsto para actualizar o preço com a evolução normal dos custos; a alteração das circunstâncias trata de factos anormais e imprevisíveis.',
  'Recomendação prática: manter o registo dos índices de preços desde a proposta.')
c('inc-lcp', L(289), 'F3',
  'Pontos do DP 282/21 apresentados: abrange empreitadas, estudos, projectos, fiscalização e fornecimento de equipamentos; variações para mais ou para menos da mão-de-obra, materiais e equipamentos de apoio; cobre o período desde o mês anterior à entrega das propostas até ao fim do prazo, incluindo prorrogações aprovadas; iniciativa de qualquer das partes, com fundamentação.',
  'Revisão mensal decorrido o primeiro ano, com reclamações até 31 de Março do ano seguinte; actualiza-se quando a variação dos coeficientes atinge 5% para mais ou para menos. Na falta de fórmula, aplica-se a fórmula-tipo da obra da mesma natureza ou mais próxima. Os índices são publicados trimestralmente por despacho conjunto.')
c('inc-lcp', L(291), 'F3',
  'Resumo: multa diária de 1‰ do valor da adjudicação no primeiro décimo do prazo, com aumento de 0,5‰ por período, sem exceder no total 20% do valor da adjudicação. As multas e os prémios liquidam-se no decurso da obra (art. 322.º).')

# ---------------- LCP: pagamentos ----------------
c('inc-lcp', L(301), 'F3',
  'Nas empreitadas o prazo de pagamento não pode passar de 60 dias e, se o contrato for omisso, é de 60 dias. Nos bens e serviços a regra é diferente (art. 360.º).')
c('inc-lcp', L(302), 'F3',
  'Juros de 2% ao ano só quando a mora exceder 90 dias; atraso superior a 6 meses dá ao empreiteiro o direito de rescindir.')
c('inc-lcp', L(303), 'F3',
  'Limite destacado: o adiantamento não pode ultrapassar 15% do valor global do contrato (n.º 7); os casos excepcionais são regulados nas regras anuais de execução do OGE. O adiantamento para materiais sujeitos a flutuação exige pedido fundamentado e garantia bancária ou seguro-caução (n.º 5).')

# ---------------- LCP: recepção e encerramento ----------------
c('inc-lcp', L(308), 'F3',
  'A recepção provisória marca o início do prazo de garantia. O prazo de garantia legal, na falta de estipulação, é de 3 anos (art. 315.º); findo esse prazo, nova vistoria leva à recepção definitiva (art. 316.º).')
c('inc-lcp', L(309), 'F1',
  'A liquidação foi tratada como o encerramento da empreitada: recolher e organizar documentos, rever as ordens de trabalho, confirmar o cumprimento das especificações, fazer a recepção definitiva, encerrar empreitada e subempreitadas, fechar a parte financeira, arquivar e registar as lições aprendidas.')
c('inc-lcp', L(311), 'F3',
  'O empreiteiro é notificado da conta final por carta registada com aviso de recepção e tem 30 dias para assinar ou reclamar. O silêncio vale aceitação (n.os 3 e 4).')
c('inc-lcp', L(316), 'F1',
  'Ligado ao certificado de conclusão e ao encerramento: à vistoria e ao auto de recepção definitiva aplicam-se os preceitos da recepção provisória (n.º 3).')
c('inc-lcp', L(323), 'F3',
  'Antes de rescindir, o Dono da Obra notifica o empreiteiro da intenção, com prazo não inferior a 8 dias para contestar. A parte que deu causa indemniza a outra (art. 324.º) e segue-se a liquidação final, com retenção do saldo como garantia (art. 330.º).')
c('inc-lcp', L(336), 'F4',
  'A tentativa de conciliação foi apresentada como mecanismo extrajudicial de resolução de litígios na execução.')
c('inc-lcp', L(341), 'F4',
  'A arbitragem é o outro mecanismo extrajudicial apontado. Os modelos de cláusula estão no Anexo VIII da LCP.',
  'Prevenção sugerida: peças claras e coerentes, objecto bem definido, critérios objectivos, decisões fundamentadas, cláusulas claras sobre riscos e resolução de conflitos e registo das ocorrências.')
c('inc-lcp', L(343), 'F1',
  'A subempreitada foi tratada como estratégia de transferência e mitigação de riscos, com o limite de 75% do valor da obra (n.º 3).',
  'Conceito associado: «privity». Só as partes do contrato podem fazer valer os seus termos. O subempreiteiro contrata com o empreiteiro, não com o Dono da Obra, e as comunicações devem respeitar essa cadeia. A LCP prevê, ainda assim, o direito de reclamação do subempreiteiro junto do Dono da Obra (art. 345.º).')

# ---------------- LCP: disposições comuns da execução ----------------
c('inc-lcp', L(358), 'F3',
  'Actos integrativos de eficácia: aprovação, ratificação, acto confirmativo, visto prévio do Tribunal de Contas, publicitação. A eficácia retroactiva só é admitida se não for proibida por lei, não lesar terceiros e não falsear a concorrência.')
c('inc-lcp', L(360), 'F3',
  'Bens e serviços: sem prazo no contrato, 30 dias após a recepção da factura. O contrato pode fixar outro prazo, em regra até 60 dias; acima disso sem motivo justificado, a cláusula é nula. Juros de mora de 2% ao ano (art. 377.º).')
c('inc-lcp', L(361), 'F3',
  'Nos contratos de bens e serviços só há revisão de preços se o contrato a determinar e fixar os termos. Nas empreitadas é ao contrário: é obrigatória (art. 289.º).')
c('inc-lcp', L(363), 'F3',
  'Os cinco poderes da Entidade Pública Contratante explicados: direcção (ordens e instruções sobre a execução), fiscalização (controlo técnico, financeiro e jurídico), modificação unilateral (por interesse público, nos limites da lei), sancionatório (sanções por incumprimento) e resolução unilateral (cessação antecipada por incumprimento grave ou interesse público).')
c('inc-lcp', L(367), 'F3',
  'Esquema da formação: dois fundamentos (alteração anormal e imprevisível das circunstâncias, ou razões de interesse público) e três formas (acordo das partes, decisão judicial ou arbitral e, no caso do interesse público, acto administrativo da Entidade Pública Contratante).')
c('inc-lcp', L(368), 'F3',
  'Três limites: preservar as prestações principais do objecto; não impedir, restringir ou falsear a concorrência; demonstrar objectivamente que a alteração, se estivesse no caderno de encargos inicial, não mudaria a ordenação das propostas. Excepção do n.º 2: natureza duradoura do vínculo e decurso do tempo.')
c('inc-lcp', L(372), 'F3',
  'Cessão e subcontratação sempre vedadas: na contratação simplificada com uma só entidade convidada; às entidades impedidas pelo art. 56.º; quando haja fortes indícios de falsear a concorrência. Dependem de autorização da Entidade Pública Contratante e dos documentos de habilitação do procedimento original.')
c('inc-lcp', L(374), 'F3',
  'Mesmo subcontratando, o co-contratante continua integralmente responsável perante a Entidade Pública Contratante.')
c('inc-lcp', L(382), 'F3',
  'O co-contratante pode resolver por incumprimento definitivo imputável à Entidade Pública Contratante ou por incumprimento de obrigações pecuniárias por mais de 6 meses.')
c('inc-lcp', L(404), 'F3',
  'Equivalente, nos bens e serviços, aos trabalhos a mais das empreitadas (art. 199.º): circunstância imprevista e inseparabilidade sem graves inconvenientes, ou estrita necessidade para concluir o objecto.')
c('inc-lcp', L(448), 'F3',
  'Ordem de aplicação na execução: Títulos V ou VI da LCP; depois, as restantes normas de direito administrativo; na falta destas, o direito civil.')
c('inc-lcp', L(17), 'F4',
  'Mecanismos administrativos: reclamação ao autor do acto e recurso hierárquico. Vantagens apontadas: celeridade e menor custo.',
  'Nota: o slide remetia o recurso tutelar para a LCP, mas ele está regulado no art. 260.º da Lei n.º 31/22 (CPA).')

# ---------------- Regulamento da UCP (DP 88/18) ----------------
c('inc-rucp', U(3), 'F2',
  'A alínea a) do n.º 1 define o Gestor de Projecto ou de Contrato. O seminário referiu que foi o DP 88/18 que instituiu esta figura, com perfil, nomeação, obrigatoriedade e competências nos arts. 20.º a 23.º.')
c('inc-rucp', U(19), 'F3',
  'Terminada a formação do contrato, a UCP transfere a informação para o Gestor, que acompanha a execução física e financeira até à extinção.')
c('inc-rucp', U(21), 'F1',
  'Nomeação na fase de preparação (iniciação e planeamento), nunca na execução. O Gestor participa no auto de consignação.',
  'O despacho de designação funciona como «termo de abertura do projecto»: reconhece o projecto, define a autoridade do Gestor e autoriza o uso de recursos da organização. Conteúdo sugerido: ver o comentário ao art. 34.º da Lei n.º 41/20.',
  'Sobre o n.º 2: a lei permite que o Gestor seja membro da Comissão de Avaliação, mas a formação recomendou que fique de fora, como perito sem voto (arts. 8.º e 43.º, n.º 6, da Lei n.º 41/20).')
c('inc-rucp', U(22), 'F3',
  'A nomeação é obrigatória nas empreitadas e no fornecimento de bens e serviços, mesmo que a UCP ainda não esteja efectivada (n.º 2).')
c('inc-rucp', U(23), 'F1',
  'A alínea c) (apoiar a EPC desde a concepção) foi ligada à evolução até ao projecto de execução. A alínea g) é a base para o órgão máximo atribuir outras competências no despacho de designação.',
  'O que o Gestor faz sem autoridade formal: coordenar contributos técnicos, de custos, jurídicos e de segurança, consolidar as peças e propô-las, acompanhar prazos e escalar bloqueios. O que não faz: aprovar peças, escolher o procedimento, obrigar outras áreas a cumprir prazos. E o Gestor não assina contratos.')
c('inc-rucp', U(23), 'F3',
  'O que monitorizar: prazo, execução física e financeira, desempenho do fornecedor e subcontratados, recursos, riscos (plano de gestão de riscos), modificações e adendas, extinção e relatórios periódicos.')
c('inc-rucp', U(23), 'F2T',
  'Questão do trabalho de avaliação: existe duplicação de funções entre o fiscal e o Gestor? Pista: a alínea b) põe o Gestor a monitorar a relação entre fiscal e empreiteiro, enquanto o fiscal verifica a execução (arts. 269.º a 272.º da Lei n.º 41/20).')

# ---------------- CPA e CPCA ----------------
c('inc-cpa', CP(252), 'F4', 'Indicado como mecanismo administrativo de resolução de litígios em contratação pública, ao lado da reclamação e do recurso hierárquico (art. 17.º da Lei n.º 41/20).')
c('inc-cpa', CP(260), 'F4', 'É aqui que está o recurso tutelar referido na formação; o slide remetia-o, por lapso, para a LCP.')
c('inc-cpca', CP(65), 'F4', 'Acção de impugnação de acto administrativo: mecanismo judicial para atacar, por exemplo, uma exclusão ou uma adjudicação depois da formação do contrato.')
c('inc-cpca', CP(81), 'F4', 'Acção de condenação à prática do acto devido, apresentada como mecanismo judicial quando a Administração não pratica o acto a que está obrigada.')
c('inc-cpca', CP(111), 'F4', 'Para os litígios da execução, a formação apontou as alíneas e), h), i) e j) do n.º 1: pagamento de quantias, indemnizações por sacrifícios de interesse público, validade, interpretação e execução de contratos e enriquecimento sem causa (incluindo a ruptura do equilíbrio financeiro por modificação unilateral).')
c('inc-cpca', CP(121), 'F4', 'Contencioso pré-contratual: incide exclusivamente sobre questões da formação do contrato (peças do procedimento e actos de exclusão, qualificação ou adjudicação).')
c('inc-cpca', CP(130), 'F4', 'Impugnação de sanções por transgressão administrativa, apresentada como mecanismo judicial próprio.')
c('inc-cpca', CP(135), 'F4', 'A suspensão da eficácia do acto ou da norma (n.º 2, alínea a)) serve para evitar ou reduzir danos enquanto o litígio é apreciado, por exemplo para travar a celebração do contrato.')

json.dump({'fontes': F, 'comentarios': C}, open('/home/claude/form/comentarios.json', 'w'), ensure_ascii=False, indent=0)
print(len(C), 'comentários;', len({(x["dip"], x["art"]) for x in C}), 'artigos')
