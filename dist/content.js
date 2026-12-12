'use strict';
// Resumos e exercícios originais em português. As referências permitem leitura na Bíblia de preferência do aluno.
const UNITS = [
 {title:'No princípio',subtitle:'As primeiras páginas de uma grande história',icon:'leaf',short:'No princípio'},
 {title:'Passos de fé',subtitle:'Coragem para confiar e continuar',icon:'path',short:'Passos de fé'},
 {title:'O caminho do amor',subtitle:'Encontros e ensinamentos de Jesus',icon:'heart',short:'O amor'},
 {title:'Igreja viva',subtitle:'Os primeiros passos dos discípulos',icon:'spark',short:'Igreja viva'}
];
const q = (prompt,options,answer,explain) => ({type:'choice',prompt,options,answer,explain});
// complete: frase com ___ no lugar da resposta. truth: verdadeiro ou falso. match: pares [esquerda, direita] já ligados corretamente.
const complete = (prompt,text,options,answer,explain) => ({type:'complete',prompt,text,options,answer,explain});
const truth = (prompt,isTrue,explain) => ({type:'truth',prompt,options:['Verdadeiro','Falso'],answer:isTrue?0:1,explain});
const match = (prompt,pairs,explain) => ({type:'match',prompt,pairs,explain});
const order = (prompt,words,explain) => ({type:'order',prompt,words,explain});
const LESSONS = [
 {id:'criacao',unit:0,title:'Um começo cheio de vida',icon:'sun',ref:'Gênesis 1:1–2:3',theme:'Criação e cuidado',reading:[
  'Gênesis abre com um mundo sem forma, vazio e escuro. Então Deus fala, e a luz surge. Dia após dia, algo novo aparece: o céu, a terra seca com suas plantas, o sol, a lua e as estrelas, os peixes e as aves.',
  'No sexto dia vêm os animais terrestres e, por fim, o ser humano. Homem e mulher são criados à imagem de Deus e recebem responsabilidade sobre a criação.',
  'Deus olha para tudo o que fez e vê que é muito bom. No sétimo dia, ele descansa e faz desse dia um dia santo.'
 ],insight:'Os dias parecem conversar entre si. No primeiro, luz e escuridão são separadas. No quarto, surgem o sol, a lua e as estrelas. O segundo prepara o céu e as águas, e o quinto traz as aves e os peixes. O terceiro faz surgir a terra seca, e o sexto traz os animais e o ser humano. Muitos leitores percebem aí um lugar preparado com cuidado antes de receber vida.',reflection:'Que pequena atitude de cuidado com a criação ou com alguém você pode praticar hoje?',questions:[
 complete('Complete o primeiro versículo da Bíblia.','No princípio criou Deus ___.',['o sol e a lua','os céus e a terra','o homem e a mulher'],1,'Gênesis 1:1 abre a Bíblia falando da criação dos céus e da terra. O sol e a lua aparecem no quarto dia, e o ser humano, no sexto.'),
 truth('No relato de Gênesis 1, a luz aparece antes do sol.',true,'A luz surge no primeiro dia (1:3), e o sol, a lua e as estrelas são feitos no quarto (1:14–19).'),
 match('Ligue cada dia ao que aparece nele.',[['1º dia','Luz'],['3º dia','Terra seca e plantas'],['4º dia','Sol, lua e estrelas'],['5º dia','Peixes e aves']],'A luz surge no primeiro dia (1:3–5), a terra seca e as plantas no terceiro (1:9–13), os astros no quarto (1:14–19), os peixes e as aves no quinto (1:20–23).'),
 q('O que Gênesis 1 diz somente sobre o ser humano?',['Foi criado no sexto dia','Recebeu a ordem de se multiplicar','Foi criado à imagem de Deus'],2,'Os animais terrestres também são do sexto dia (1:24–25), e os peixes e as aves também recebem a ordem de se multiplicar (1:22). Só o ser humano é descrito como criado à imagem de Deus (1:26–27).'),
 q('Alguém chega à igreja pela primeira vez e fica sozinho em um canto. Qual atitude combina com Gênesis 1:27?',['Esperar que a liderança perceba e vá até lá','Ir ao encontro da pessoa, porque ela tem valor diante de Deus','Conversar só depois de saber se ela vai continuar vindo'],1,'Se toda pessoa foi criada à imagem de Deus, o valor dela não depende de cargo, costume ou tempo de igreja. Acolher é um jeito de reconhecer isso.')
 ]},
 {id:'jardim',unit:0,title:'Um jardim para cuidar',icon:'leaf',ref:'Gênesis 2:8–17; 3:1–13',theme:'Cuidado e escolhas',reading:'Deus coloca o ser humano no jardim do Éden para cultivá-lo e guardá-lo. O jardim oferece alimento e vida, mas existe uma orientação sobre a árvore do conhecimento do bem e do mal. A narrativa da desobediência mostra que nossas escolhas têm consequências e afetam nossos relacionamentos.',reflection:'De que pessoa, lugar ou responsabilidade você pode cuidar melhor?',questions:[
 q('Qual tarefa o ser humano recebeu no jardim?',['Construir uma cidade','Cultivar e guardar o jardim','Dar nome às estrelas'],1,'Em Gênesis 2:15, a tarefa é cultivar e guardar o jardim.'),
 q('Como se chama o jardim do relato?',['Getsêmani','Sinai','Éden'],2,'Gênesis 2:8 apresenta o jardim no Éden.'),
 q('Sobre qual árvore havia uma orientação de não comer?',['A árvore do conhecimento do bem e do mal','Uma oliveira','Uma figueira'],0,'A orientação aparece em Gênesis 2:16–17.'),
 q('Que tema atravessa essa narrativa?',['As escolhas e suas consequências','A construção do templo','A viagem para Belém'],0,'Gênesis 3 narra consequências da desobediência e rupturas nos relacionamentos.')
 ]},
 {id:'noe',unit:0,title:'Depois da chuva',icon:'sun',ref:'Gênesis 6:13–22; 8:6–12; 9:8–17',theme:'Aliança e recomeço',reading:'Noé recebe a orientação de construir uma arca para preservar sua família e os animais diante do dilúvio. Depois das águas, uma pomba retorna com uma folha de oliveira. Deus estabelece uma aliança com Noé e os seres vivos, e o arco nas nuvens é apresentado como sinal dessa aliança.',reflection:'Qual recomeço você quer acolher com mais esperança?',questions:[
 q('O que Noé construiu?',['Uma torre','Uma arca','Um palácio'],1,'Em Gênesis 6:14, Noé recebe a orientação para construir uma arca.'),
 q('O que a pomba trouxe quando voltou?',['Uma pedra','Uma semente de trigo','Uma folha de oliveira'],2,'Gênesis 8:11 conta que a pomba trouxe uma folha nova de oliveira.'),
 q('Qual sinal acompanha a aliança após o dilúvio?',['O arco nas nuvens','Uma coluna de fogo','Uma estrela'],0,'O arco nas nuvens é o sinal da aliança em Gênesis 9:12–17.'),
 order('Organize os acontecimentos.',['Construção da arca','Dilúvio','Sinal da aliança'],'A construção vem antes do dilúvio, e a aliança com seu sinal é apresentada depois.')
 ]},
 {id:'abraao',unit:1,title:'O primeiro passo',icon:'path',ref:'Gênesis 12:1–9; 15:1–6',theme:'Chamado e confiança',reading:'Deus chama Abrão, mais tarde chamado Abraão, a deixar sua terra e seguir para uma terra que lhe seria mostrada. O chamado vem acompanhado de uma promessa de bênção que alcançaria outras famílias. Em outro momento, Deus usa as estrelas como imagem da numerosa descendência prometida. Abraão crê nessa promessa.',reflection:'Qual próximo passo pede coragem e confiança de você?',questions:[
 q('O que o chamado pede a Abrão?',['Que deixe sua terra e siga adiante','Que construa a arca','Que governe o Egito'],0,'Gênesis 12:1 apresenta o chamado para deixar sua terra e ir à terra que Deus mostraria.'),
 q('A bênção prometida alcançaria…',['Apenas os reis','Outras famílias da terra','Somente os animais'],1,'Gênesis 12:3 amplia o horizonte da bênção para as famílias da terra.'),
 q('O que Deus usa como imagem da descendência?',['As pedras do templo','As ondas do Nilo','As estrelas'],2,'Em Gênesis 15:5, Deus convida Abrão a olhar o céu e contar as estrelas.'),
 q('Como Abrão responde à promessa em Gênesis 15:6?',['Ele crê em Deus','Ele constrói uma torre','Ele volta para o Egito'],0,'Gênesis 15:6 descreve a confiança de Abrão em Deus.')
 ]},
 {id:'moises',unit:1,title:'Um caminho de liberdade',icon:'path',ref:'Êxodo 3:1–12; 14:21–31; 16:1–18',theme:'Libertação e provisão',reading:'Moisés encontra uma sarça que queima sem ser consumida. Ali, Deus o chama para conduzir os israelitas para fora do Egito. A travessia do mar marca a saída da escravidão. No deserto, o povo recebe alimento: o maná. A jornada ensina a confiar na provisão de cada dia e a caminhar como comunidade.',reflection:'Que provisão do cotidiano você costuma deixar de agradecer?',questions:[
 q('Onde Deus chama Moisés em Êxodo 3?',['Junto de uma sarça que ardia','Dentro da arca de Noé','No palácio de Davi'],0,'Êxodo 3:2–4 descreve a sarça que arde sem ser consumida.'),
 q('De onde os israelitas foram libertados?',['De Belém','Do Egito','De Nazaré'],1,'O livro de Êxodo narra a libertação da escravidão no Egito.'),
 q('O que é o maná na narrativa?',['Uma cidade fortificada','Um instrumento musical','Um alimento recebido no deserto'],2,'Em Êxodo 16, o maná é alimento para o povo no deserto.'),
 order('Coloque os momentos na ordem da história.',['Chamado de Moisés','Travessia do mar','Maná no deserto'],'Esses momentos aparecem em Êxodo 3, 14 e 16, nessa ordem.')
 ]},
 {id:'davi',unit:1,title:'Coragem além do tamanho',icon:'spark',ref:'1 Samuel 16:1–13; 17:32–50',theme:'Coragem e coração',reading:'Na escolha de um novo rei, Samuel aprende que o olhar de Deus vai além da aparência. Davi, o mais novo de seus irmãos, é escolhido. Mais tarde, diante do guerreiro Golias, Davi recusa uma armadura à qual não está acostumado. Ele enfrenta o desafio com uma funda, pedras e confiança em Deus.',reflection:'Onde você pode trocar uma comparação por uma atitude de coragem?',questions:[
 q('O que a narrativa da escolha de Davi valoriza?',['A altura','A riqueza','O coração'],2,'1 Samuel 16:7 contrasta a aparência exterior com o coração.'),
 q('Quem foi o guerreiro enfrentado por Davi?',['Golias','Faraó','Herodes'],0,'1 Samuel 17 narra o encontro entre Davi e Golias.'),
 q('O que Davi usou contra Golias?',['Uma funda e uma pedra','Uma carruagem','A armadura de Saul'],0,'Segundo 1 Samuel 17:49–50, Davi vence com uma funda e uma pedra.'),
 q('Por que Davi deixou a armadura de Saul?',['Porque ela era feita de madeira','Porque não estava acostumado a usá-la','Porque Golias pediu'],1,'Em 1 Samuel 17:39, Davi diz que não consegue andar com a armadura porque não está acostumado.')
 ]},
 {id:'jesus',unit:2,title:'Um convite para seguir',icon:'heart',ref:'Mateus 4:18–22; 5:1–12',theme:'Chamado e bem-aventuranças',reading:'À beira do mar da Galileia, Jesus chama pescadores para segui-lo. Pedro, André, Tiago e João deixam suas redes e o acompanham. No Sermão do Monte, Jesus anuncia as bem-aventuranças. Entre elas estão os misericordiosos e os que promovem a paz: um convite a uma vida que transforma relações.',reflection:'Como você pode promover a paz em uma conversa hoje?',questions:[
 q('Qual era o trabalho de Pedro e André quando foram chamados?',['Pescadores','Cobradores de impostos','Soldados'],0,'Mateus 4:18 apresenta os dois irmãos como pescadores.'),
 q('Qual é o convite de Jesus a esses discípulos?',['Construam um palácio','Sigam-me','Atravessem o deserto sozinhos'],1,'Em Mateus 4:19, Jesus os convida a segui-lo.'),
 q('Quem aparece nas bem-aventuranças?',['Os que acumulam mais riquezas','Os que nunca precisam de ajuda','Os misericordiosos'],2,'Mateus 5:7 chama os misericordiosos de bem-aventurados.'),
 q('Que atitude se relaciona a Mateus 5:9?',['Promover a paz','Vencer todas as discussões','Evitar qualquer gesto de bondade'],0,'Mateus 5:9 destaca os que promovem a paz.')
 ]},
 {id:'samaritano',unit:2,title:'Quem é o meu próximo?',icon:'heart',ref:'Lucas 10:25–37',theme:'Compaixão em ação',reading:'Um homem é atacado no caminho de Jerusalém para Jericó. Duas pessoas passam por ele sem ajudar. Um samaritano se aproxima, cuida de seus ferimentos e o leva a uma hospedaria. Ao final da parábola, Jesus destaca quem agiu com misericórdia e convida seu ouvinte a fazer o mesmo.',reflection:'Quem precisa de uma ajuda concreta sua nesta semana?',questions:[
 q('Onde estava o homem da parábola?',['No caminho de Jerusalém para Jericó','Em um barco na Galileia','Dentro do templo'],0,'Lucas 10:30 situa a história no caminho de Jerusalém para Jericó.'),
 q('Quem parou para cuidar do homem ferido?',['Um rei','Um samaritano','Um soldado romano'],1,'O samaritano se compadece e se aproxima para ajudar em Lucas 10:33–34.'),
 q('O que o samaritano fez?',['Apenas observou de longe','Esperou outra pessoa ajudar','Cuidou das feridas e providenciou hospedagem'],2,'Lucas 10:34–35 descreve cuidado concreto e continuidade da ajuda.'),
 q('Qual atitude é destacada no final?',['Agir com misericórdia','Buscar reconhecimento','Ajudar apenas os amigos'],0,'Em Lucas 10:36–37, Jesus liga ser próximo ao exercício da misericórdia.')
 ]},
 {id:'reencontro',unit:2,title:'Sempre há um caminho de volta',icon:'heart',ref:'Lucas 15:11–32',theme:'Retorno e acolhimento',reading:'Jesus conta sobre um filho que recebe sua parte dos bens, parte para longe e desperdiça tudo. Ao enfrentar necessidade, decide voltar. O pai o vê ainda à distância, corre para abraçá-lo e celebra sua volta. O filho mais velho reage com indignação, e o pai também sai para conversar com ele. A parábola convida a refletir sobre arrependimento, acolhimento e graça.',reflection:'Existe uma relação em que você pode dar um passo de reconciliação?',questions:[
 q('O que o filho mais novo faz depois de receber os bens?',['Guarda tudo em casa','Parte e desperdiça seus recursos','Constrói o templo'],1,'Lucas 15:13 conta que ele parte para uma região distante e desperdiça seus bens.'),
 q('Como o pai reage ao ver o filho voltando?',['Corre para abraçá-lo','Fecha a porta','Exige que ele vá embora'],0,'Lucas 15:20 descreve a compaixão do pai e seu abraço.'),
 q('Como o filho mais velho reage à celebração?',['Não percebe a festa','Vai embora imediatamente','Fica indignado'],2,'Lucas 15:28 descreve sua indignação, e o pai sai para conversar com ele.'),
 order('Organize os momentos do filho mais novo.',['Partida','Decisão de voltar','Acolhimento do pai'],'A narrativa segue a partida, o reconhecimento da necessidade e a volta acolhida pelo pai.')
 ]},
 {id:'pentecostes',unit:3,title:'O vento e a comunidade',icon:'spark',ref:'Atos 2:1–12, 42–47',theme:'Unidade e partilha',reading:'No dia de Pentecostes, os discípulos estavam reunidos em Jerusalém quando um som como de vento forte encheu a casa. Cheios do Espírito Santo, passaram a anunciar as maravilhas de Deus em várias línguas. A comunidade nascente perseverava no ensino, na comunhão, no partir do pão e nas orações, repartindo o que tinha com quem precisava.',reflection:'Como você pode fortalecer a comunhão e a partilha na sua comunidade hoje?',questions:[
 q('O que os discípulos faziam quando o Espírito Santo desceu em Pentecostes?',['Estavam reunidos em Jerusalém','Navegavam pelo mar da Galileia','Dormiam no jardim do Éden'],0,'Atos 2:1–4 mostra os discípulos reunidos no mesmo lugar em Jerusalém.'),
 q('O que marcou a vida da primeira comunidade em Atos 2:42?',['Isolamento e silêncio','Ensino, comunhão, partir do pão e orações','Construção de muralhas'],1,'Atos 2:42 resume os pilares da vida comunitária dos primeiros cristãos.'),
 q('Como a comunidade lidava com as necessidades materiais?',['Cada um guardava apenas para si','Ignoravam os mais pobres','Repartiam os bens conforme a necessidade'],2,'Atos 2:44–45 descreve a generosidade e o cuidado mútuo entre os irmãos.'),
 order('Coloque os acontecimentos em ordem.',['Reunião em Jerusalém','Descida do Espírito','Partilha na comunidade'],'Em Atos 2, os discípulos estão reunidos, recebem o Espírito Santo e passam a viver em comunhão e partilha.')
 ]},
 {id:'paulo',unit:3,title:'Luz no caminho de Damasco',icon:'sun',ref:'Atos 9:1–19',theme:'Transformação e chamado',reading:'Saulo perseguia os seguidores de Jesus com grande zelo. A caminho de Damasco, uma luz do céu brilhou ao seu redor, e ele ouviu a voz de Jesus. Cego por três dias, Saulo foi acolhido por Ananias, que orou por ele. Ao recuperar a vista, foi batizado e passou a anunciar o evangelho que antes combatia.',reflection:'Que área da sua vida precisa de um novo olhar e de uma mudança de direção?',questions:[
 q('Para qual cidade Saulo estava viajando quando viu a luz?',['Jericó','Damasco','Belém'],1,'Atos 9:3 situa o encontro de Saulo com Jesus no caminho para Damasco.'),
 q('Quem Deus enviou para orar por Saulo e acolhê-lo?',['Ananias','Gamaliel','Herodes'],0,'Em Atos 9:10–17, Ananias vence o medo e impõe as mãos sobre Saulo.'),
 q('O que aconteceu com Saulo logo após recuperar a vista?',['Voltou a perseguir a igreja','Escondeu-se no deserto','Foi batizado e passou a anunciar Jesus'],2,'Atos 9:18–20 registra o batismo e o início da pregação de Saulo.'),
 order('Organize a sequência da transformação.',['Luz no caminho','Oração de Ananias','Batismo de Saulo'],'Atos 9 narra a luz na estrada, a visita de Ananias e o batismo de Saulo.')
 ]},
 {id:'filipos',unit:3,title:'Cânticos na prisão',icon:'heart',ref:'Atos 16:22–34',theme:'Alegria e testemunho',reading:'Em Filipos, Paulo e Silas foram presos injustamente após ajudar uma jovem. Mesmo feridos e com os pés presos no tronco, eles oravam e cantavam hinos a Deus à meia-noite. Um terremoto abriu as portas da prisão, mas nenhum prisioneiro fugiu. Ao ver isso, o carcereiro perguntou o que fazer para ser salvo, e toda a sua casa creu em Jesus.',reflection:'Em meio a uma situação difícil, o que pode sustentar sua esperança hoje?',questions:[
 q('O que Paulo e Silas faziam à meia-noite na prisão?',['Reclamavam em silêncio','Oravam e cantavam hinos a Deus','Planejavam uma fuga'],1,'Atos 16:25 mostra Paulo e Silas orando e cantando louvores enquanto os outros presos ouviam.'),
 q('Qual foi a reação do carcereiro ao ver que ninguém havia fugido?',['Perguntou o que fazer para ser salvo','Fugiu da cidade','Prendeu os outros guardas'],0,'Em Atos 16:30, o carcereiro pergunta: "Senhores, que devo fazer para ser salvo?"'),
 q('O que aconteceu com a família do carcereiro naquela mesma noite?',['Foram expulsos de Filipos','Ouviram a palavra e foram batizados','Recusaram receber Paulo e Silas'],1,'Atos 16:32–34 relata que toda a casa ouviu a mensagem, creu e foi batizada.'),
 order('Coloque os fatos na ordem da narrativa.',['Prisão em Filipos','Hinos à meia-noite','Conversão do carcereiro'],'Em Atos 16, Paulo e Silas são presos, cantam hinos e o carcereiro com sua família crêem em Jesus.')
 ]}
];
