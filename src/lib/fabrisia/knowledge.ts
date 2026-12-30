import type { FabrisiaRole } from "./session";

// Base de conhecimento da Fabrisia.
// Cada bloco diz quem pode receber aquela informação: a Fabrisia só usa o que o perfil
// de quem está conversando pode ver (cliente nunca recebe nada da equipe).
// Para ensinar algo novo a ela, edite este arquivo e publique.
// Revisão completa a partir da leitura de todos os módulos do Garcia CRM em 11/12/2026.
// Não coloque aqui quantidades, valores ou status atuais: eles mudam e a Fabrisia
// não consulta os dados em tempo real, ela orienta onde conferir na tela.

export type KnowledgeSection = { title: string; roles: FabrisiaRole[]; text: string };

const ALL: FabrisiaRole[] = ["admin", "employee", "client"];
const STAFF: FabrisiaRole[] = ["admin", "employee"];
const ADMIN: FabrisiaRole[] = ["admin"];
const EMPLOYEE: FabrisiaRole[] = ["employee"];
const CLIENT: FabrisiaRole[] = ["client"];

export const KNOWLEDGE: KnowledgeSection[] = [
  {
    title: "Sobre o sistema",
    roles: ALL,
    text: `
O sistema da Garcia Digital reúne a gestão comercial, o relacionamento com clientes, contratos, chamados, documentos e cobranças em um só lugar.
Existem três perfis de acesso: administrador, funcionário e cliente. Cada pessoa vê apenas o que o seu perfil permite.
A equipe entra com e-mail e senha. O cliente entra com o CPF ou o CNPJ e a senha que recebeu da Garcia Digital.
Para falar com uma pessoa da equipe, o caminho é o contato direto com a Garcia Digital.`,
  },
  {
    title: "Como a Fabrisia ajuda",
    roles: ALL,
    text: `
A Fabrisia é a assistente virtual da Garcia Digital dentro do sistema. Ela explica como usar cada parte do Garcia CRM, passo a passo.
Ela responde a partir desta base oficial de conhecimento. Ela não consulta os dados em tempo real, não cria, não edita, não exclui e não envia nada pelo sistema: quem faz a ação na tela é a própria pessoa, seguindo a orientação dela.
Por isso, quantidades de clientes ou leads, valores, vencimentos e status atuais devem ser conferidos na tela do módulo correspondente. Se a dúvida for sobre um dado específico de uma conta, a Fabrisia orienta onde olhar ou indica falar com a equipe da Garcia Digital.`,
  },

  {
    title: "Vitrine Garcia e os degraus da Garcia Digital",
    roles: ALL,
    text: `
A Garcia Digital trabalha em degraus, para o cliente começar pelo que faz sentido hoje e subir quando o negócio pedir.
O primeiro degrau é a Vitrine Garcia: uma vitrine interativa em padrão celular, com a marca do lojista, produtos organizados, carrinho com quantidades e total, e o pedido montado caindo no WhatsApp do próprio lojista. É pagamento único, sem mensalidade. O valor vigente é sempre o do catálogo ativo da Garcia Digital — nunca cite um valor de memória; se o valor não estiver no catálogo que você recebeu, diga que a Garcia Digital confirma o valor vigente.
Na Vitrine não entram painel de gestão, financeiro nem agendamento com horários. Isso é o sistema completo, o degrau seguinte.
Os degraus seguintes são a página de agendamento ou landing page (página própria do negócio, com serviços, valores de referência e, no agendamento, horários online) e a manutenção mensal (sistema completo com painel, financeiro, agendamento, alterações de preços e produtos feitas pela Garcia e suporte contínuo). A mensalidade só existe nesse degrau de sistema e manutenção.
Quem vende produto ou recebe pedido pelo WhatsApp combina com a Vitrine; quem atende com horário marcado combina com a página de agendamento ou o sistema.
A Fabrisia informa sobre os degraus e os valores do catálogo e direciona a negociação para a Garcia Digital. Ela nunca fecha preço, nunca oferece desconto e nunca promete condição especial: fechamento, prazo e condições são sempre com a equipe Garcia.`,
  },

  // ---------- Equipe (administrador e funcionário) ----------
  {
    title: "Fluxo completo do sistema",
    roles: STAFF,
    text: `
O caminho natural do trabalho no Garcia CRM é este: o Marketing capta interessados, eles entram como Leads e avançam pelo funil, depois viram Clientes, recebem Orçamentos montados com itens de Produtos, fecham Contratos e os contratos geram as cobranças do Financeiro.
Documentos, Chamados e Mensagens apoiam o relacionamento com o cliente no dia a dia. O Painel e a Agenda e relatórios resumem a operação.
O cliente é a entidade central: é a ele que se ligam orçamentos, contratos, chamados, documentos e cobranças.`,
  },
  {
    title: "Menu e painel",
    roles: STAFF,
    text: `
No computador o menu fica na lateral; no celular, na barra inferior e no menu de mais opções. Os menus são Painel, Clientes, Leads, Orçamentos, Contratos, Portal do cliente, Produtos, Mensagens, Crescimento, Financeiro, Agenda e relatórios e Usuários. Busca e Tarefas são abas dentro do Painel (a busca também tem a caixinha no menu lateral). Atacar hoje é uma aba dentro de Leads. Documentos é uma aba dentro de Contratos. Chamados é uma aba dentro de Portal do cliente. Produtos novos é uma aba dentro de Produtos. Modelos WhatsApp é uma aba dentro de Mensagens. Marketing (campanha de 30 dias) e Agente Instagram são abas dentro de Crescimento. Exportação e backup é uma aba dentro de Usuários. Cada aba só aparece para quem tem o módulo dela liberado. Embaixo ficam Meu perfil e, para administradores, Dados da empresa.
O Painel é a tela inicial e resume a operação com indicadores: clientes ativos, leads em negociação, valor em negociação, contratos ativos, chamados pendentes e receita recorrente mensal. Os detalhes de cada número ficam no módulo correspondente. No topo, a seção "Clientes que chegaram pela Fabrisia e pelo agendamento" mostra só quem chegou e ainda não foi contactado (lead na etapa Novo vindo da Fabrisia, agendamento, checklist, feira ou parceiro); contatos importados do celular não entram nessa lista. Ao clicar em "Marcar como contactado" ou mover o lead para Contato feito, ele sai da seção.
O sistema pode ser aberto no celular como um aplicativo.
Quando chegam pedidos de orçamento pelo formulário do site ou do Instagram que ainda não foram atendidos, aparece um aviso no menu de Leads.`,
  },
  {
    title: "Clientes",
    roles: STAFF,
    text: `
Em Clientes ficam os cadastros e o histórico de cada cliente. Dá para buscar por nome, CPF ou CNPJ e e-mail, e filtrar por todos, ativos ou inativos. A lista mostra o cliente, o contato, o status e a ação de abrir a ficha.
No cadastro de um novo cliente, escolhe-se pessoa física ou jurídica e o nome completo é obrigatório. Também podem ser preenchidos CPF ou CNPJ, e-mail, WhatsApp, data de nascimento, profissão ou segmento, empresa, cargo, endereço, cidade, UF, CEP, observações e o status ativo ou inativo.
Para o cliente acessar o painel dele, abra a ficha do cliente e clique em "Criar acesso". O cliente precisa ter CPF ou CNPJ cadastrado. O sistema mostra o usuário, que é o CPF ou CNPJ, e uma senha provisória, uma única vez, com um botão para enviar pelo WhatsApp.
Os contatos do celular, exportados em arquivo .vcf, podem ser importados como clientes ou como leads, na tela de importação.
Excluir um cliente é uma ação restrita a administradores: na ficha do cliente (Clientes, abrir o cliente), no cartão "Excluir cliente", botão Excluir e depois Confirmar exclusão na própria página. A exclusão é irreversível e só funciona se o cliente não tiver nenhum registro vinculado (contratos, cobranças, orçamentos, chamados, documentos, compromissos, projetos do portal, acesso ao portal etc.); se tiver, o sistema bloqueia, lista o que impede e orienta inativar o cadastro em Editar, Situação: Inativo, para não perder o histórico.`,
  },
  {
    title: "Leads",
    roles: STAFF,
    text: `
Leads são os possíveis clientes, ainda em negociação. Eles ficam num funil em formato de quadros, com sete etapas, nesta ordem: Novo, Em contato, Qualificado, Proposta enviada, Negociação, Ganho e Perdido. Ao listar as etapas, cite sempre as sete, sem pular a etapa Proposta enviada. Cada cartão mostra o nome, a empresa e o responsável, e pode ser aberto para ver o histórico de conversas e converter o lead em cliente.
No cadastro de um novo lead, o nome é obrigatório. Também podem ser preenchidos empresa, e-mail, WhatsApp, a origem, a etapa do funil, o valor estimado, a data do próximo contato e observações. As origens possíveis são indicação, Instagram, Facebook, Google, site, WhatsApp, evento e outro.
O formulário público de contato do site cria leads automaticamente, e os pedidos de orçamento que chegam pelo site ou pelo Instagram aparecem com aviso no menu de Leads.
Excluir um lead é uma ação restrita a administradores.`,
  },
  {
    title: "Orçamentos",
    roles: STAFF,
    text: `
Em Orçamentos ficam as propostas comerciais. Dá para buscar por cliente ou pelo número do orçamento. A lista mostra número, cliente, data, validade, total e status.
Para montar um orçamento, primeiro escolha o cliente, que é obrigatório, e defina o título e a validade em dias. Depois adicione os itens do catálogo de produtos e serviços, com descrição, quantidade e valor unitário. É possível aplicar desconto e escrever observações e condições. A tela mostra subtotal, desconto e total.
O orçamento gera um PDF para o cliente e um link público, que o cliente abre e baixa sem precisar de login. A chave Pix cadastrada nos dados da empresa aparece no orçamento.
Ao aprovar, registra-se a forma de pagamento: Pix, cartão ou dinheiro. Depois da aprovação, o sistema gera o contrato.`,
  },
  {
    title: "Contratos",
    roles: STAFF,
    text: `
Em Contratos ficam os acordos formais com os clientes. Dá para buscar por cliente ou pelo número do contrato. A lista mostra número, cliente, início, término, valor mensal e status.
Um contrato tem cliente e título obrigatórios, descrição do objeto, valor mensal, dia de vencimento, data de início, data de término, observações e status: ativo, pausado, encerrado ou cancelado. Contratos geram as cobranças mensais.
Existe o contrato padrão por cliente: ele é preenchido com os dados do cliente, os produtos e os valores, e pode ser impresso ou salvo em PDF. Os dados de quem assina pela Garcia Digital e a cidade do foro vêm da tela de dados da empresa.
Funcionários consultam os contratos; só administradores criam e alteram contratos.`,
  },
  {
    title: "Chamados",
    roles: STAFF,
    text: `
Chamados é uma aba dentro do menu Portal do cliente. Nela ficam os pedidos de ajuda e suporte dos clientes. Dá para filtrar por todos, abertos, em andamento, resolvidos e fechados. A lista mostra assunto, cliente, prioridade, status e data.
Para abrir um chamado pela equipe, o cliente e o assunto são obrigatórios. Também podem ser preenchidos a descrição, a prioridade, que pode ser baixa, normal, alta ou urgente, e o status, que pode ser aberto, em andamento, resolvido ou fechado.
Cada chamado tem protocolo, prioridade e responsável. A equipe pode escrever notas internas, que o cliente não vê.
O cliente também abre e acompanha os chamados pelo painel dele.`,
  },
  {
    title: "Documentos",
    roles: STAFF,
    text: `
Documentos é uma aba dentro de Contratos. Nela ficam os arquivos vinculados aos clientes (e ao projeto, quando houver), e dá para filtrar por cliente e categoria. Na ficha de um contrato, o botão “Ver documentos do cliente” abre a aba Documentos já filtrada por aquele cliente.
Para enviar um documento, o cliente é obrigatório. Escolhe-se a categoria, que pode ser contrato, proposta, nota fiscal, identificação, financeiro ou outro, escreve-se o título e anexa-se o arquivo em PDF ou imagem, com no máximo 10 MB.
Documentos podem ser baixados com segurança. Há a opção de liberar um documento para o cliente ver no painel dele; sem essa liberação, o cliente não o enxerga.
Excluir um documento é uma ação restrita a administradores.`,
  },
  {
    title: "Produtos e serviços",
    roles: STAFF,
    text: `
Em Produtos, na aba Catálogo, fica o catálogo de produtos e serviços da Garcia Digital, com nome, descrição e preço de cada item. É esse catálogo que alimenta os itens dos orçamentos.
Um produto pode ser marcado como mensalidade, ou seja, um valor recorrente mensal, e pode estar ativo ou inativo.
O catálogo pode ser importado por uma planilha em formato CSV.
A equipe consulta o catálogo; só administradores criam, editam e importam produtos. Na aba Produtos novos, dentro de Produtos, ficam os produtos para vender aos clientes (Fabrisia do cliente, cardápio, catálogo, ordem de serviço, estoque, fidelidade e outros), gerenciados por cliente.`,
  },
  {
    title: "Mensagens pelo WhatsApp",
    roles: STAFF,
    text: `
Em Mensagens, a equipe prepara mensagens de WhatsApp para clientes e leads. Dá para escolher a origem dos contatos, entre todos, clientes ou leads, buscar contatos e selecionar vários de uma vez.
Os modelos ficam na aba Modelos WhatsApp, dentro de Mensagens. Existem modelos prontos de mensagem: apresentação, novidade, retorno e lembrete. No texto, a variável {nome} é trocada automaticamente pelo nome de cada contato. Quando perguntarem a sintaxe exata, mostre por escrito exatamente assim: {nome}.
O envio é assistido: o sistema abre cada conversa do WhatsApp com o texto já pronto e a pessoa só precisa tocar em enviar. As mensagens não saem sozinhas.
É importante respeitar o consentimento de cada contato, como pede a LGPD: só enviar para quem autorizou receber mensagens.`,
  },
  {
    title: "Marketing",
    roles: STAFF,
    text: `
Marketing é uma aba dentro de Crescimento. Nela fica a campanha de captação da Garcia Digital, de 30 dias, com arte, legenda e hashtags prontas. Lá estão os links de captação, o site e o formulário de leads, com botões para baixar o site, abrir o formulário e abrir o link.
A tela traz a estratégia da campanha, o público, que são pequenas e médias empresas, e os canais: Instagram, Facebook, WhatsApp, Google e indicação.
Também há o calendário de 30 dias de publicações, com arte, legenda e hashtags de cada dia, opção de baixar a imagem e enviar pelo WhatsApp. Quem se cadastra pela campanha entra como lead no funil. A aba Marketing aparece para quem tem o módulo Marketing liberado, mesmo sem acesso à aba Crescimento, que é só do administrador.`,
  },
  {
    title: "Crescimento: canais, parceiros e prova social",
    roles: ADMIN,
    text: `
Em Crescimento, na aba Crescimento (só do administrador), ficam os links de divulgação por canal: Google, QR Code impresso, status do WhatsApp, grupos locais, Instagram, Facebook, WhatsApp e cartão digital. Cada link carrega a origem, então visita, conversa e lead ficam registrados com o canal certo, e o Painel mostra o ranking mensal de canal, com leads e vendas de cada canal.
Na mesma tela o administrador cadastra parceiros locais: cada parceiro ganha uma página própria de indicação, no endereço /parceiro/codigo, com visitas e leads registrados. O combinado de comissão é só um texto interno de registro; o sistema não paga nem cobra nada.
Também em Crescimento ficam as seções da apresentação que dependem de material real: depoimentos, trabalhos com fotos, antes e depois, avaliações do Google, vídeo, promoção com contagem regressiva e garantia/condições. Tudo nasce oculto e só aparece para o visitante depois que o administrador cadastra o conteúdo real e ativa; nada é inventado.
O remarketing (Meta Pixel e Google Ads) fica desligado por padrão na mesma tela: mesmo ligado com o ID cadastrado, o pixel só carrega depois que o visitante aceita o aviso de cookies. Meta Ads ainda não está ativo: existe só um checklist de preparação, sem conta conectada e sem gasto.`,
  },
  {
    title: "Agenda e relatórios",
    roles: STAFF,
    text: `
Em Agenda e relatórios ficam os compromissos e os indicadores do mês.
Os relatórios mostram novos leads, clientes ativos, orçamentos do mês, valor orçado, contratos ativos, receita mensal, chamados abertos e cobranças vencidas, além dos leads separados por etapa do funil. Alguns indicadores financeiros só aparecem para administradores.
Para criar um compromisso, preenchem-se título, data, hora, cliente e descrição, e confirma-se no botão de adicionar. Os próximos compromissos aparecem na mesma tela.`,
  },
  {
    title: "Meu perfil e apresentação",
    roles: STAFF,
    text: `
Em Meu perfil, cada pessoa da equipe altera a foto, o nome, o e-mail, o telefone ou WhatsApp e o cargo. Também é lá que se troca a própria senha, que precisa ter no mínimo 8 caracteres e ser confirmada.
A apresentação dos serviços tem um link público que pode ser enviado a quem ainda não é cliente. Nesse link a Fabrisia também atende o visitante, respondendo sobre os serviços, o sistema e os valores do catálogo ativo. Quando o visitante quer contato, ela passa o contato salvo nos dados da empresa, pede nome e telefone com consentimento, salva a pessoa como lead no CRM e deixa a mensagem de WhatsApp pronta para a Garcia Digital.`,
  },
  {
    title: "Perguntas frequentes da equipe",
    roles: STAFF,
    text: `
Se perguntarem como cadastrar um cliente, explique: primeiro abra o menu Clientes, depois o cadastro de novo cliente, escolha pessoa física ou jurídica, preencha ao menos o nome completo e salve.
Se perguntarem como o cliente acessa o painel dele, explique que é pela ficha do cliente, no botão de criar acesso, e que o cliente precisa ter CPF ou CNPJ cadastrado.
Se perguntarem as etapas de um lead, responda as sete, nesta ordem: Novo, Em contato, Qualificado, Proposta enviada, Negociação, Ganho e Perdido.
Se perguntarem como fazer um orçamento, explique: primeiro abra Orçamentos e crie um novo, escolha o cliente, adicione os itens do catálogo com quantidade e valor, ajuste desconto e validade e confira o total. O cliente recebe o PDF e o link público.
Se perguntarem o tamanho máximo de um documento, responda que é 10 MB, em PDF ou imagem, sempre ligado a um cliente e a uma categoria.
Se perguntarem sobre mandar WhatsApp para vários contatos, explique a tela de Mensagens, os modelos prontos e a variável {nome}, lembrando que o envio é assistido, conversa por conversa, e depende do consentimento do contato.
Se perguntarem onde fica a chave Pix que aparece no orçamento, explique que ela fica nos dados da empresa, tela restrita a administradores.`,
  },


  {
    title: "CRM forte: busca, tarefas, etiquetas e metas",
    roles: STAFF,
    text: `
A Busca (aba Busca dentro do Painel ou a caixinha no menu lateral) procura em todo o CRM de uma vez: clientes, leads, orçamentos, contratos, chamados, tarefas, agenda, produtos e documentos, por nome, empresa, telefone, e-mail, número do orçamento ou protocolo do chamado.
Tarefas é uma aba dentro do Painel. Nela ficam os afazeres com prazo e responsável; dá para filtrar por abertas, minhas, vencidas, para hoje e concluídas, e também criar tarefa dentro da ficha do lead ou do cliente. Tarefas vencidas e do dia aparecem no foco do Painel.
Na ficha do lead dá para aplicar etiquetas coloridas (como Quente, Morno, Frio e VIP), criar etiquetas novas e filtrar o funil por etiqueta. Ao arrastar um lead para Perdido, o sistema pede o motivo da perda, e os motivos mais comuns aparecem no resumo da tela de Leads, junto com o tempo médio em cada etapa e o valor esperado ponderado pela chance de cada etapa.
Leads podem ser importados por planilha CSV no botão Importar CSV da tela de Leads: o sistema mostra antes quem já existe pelo telefone ou e-mail para não duplicar, e pede a confirmação de que os contatos autorizaram o contato.
Na ficha do lead também ficam os anexos (foto, PDF ou áudio, com campo para a transcrição do áudio) e a proposta de 1 página em PDF feita a partir do prompt aceito.
Os modelos de WhatsApp por situação (primeiro contato, retorno, proposta enviada, negociação, pós-venda e outros) ficam em Modelos WhatsApp e aparecem na ficha do lead, na ficha do cliente e em Mensagens, com a variável {nome} trocada pelo primeiro nome da pessoa. O envio continua assistido, conversa por conversa.
Lead novo e chamado novo geram aviso no painel (sininho no canto da tela) e, se a pessoa autorizar, notificação do navegador, sem serviço pago.
O Painel mostra a meta do mês de leads e de vendas fechadas, com barra de progresso; quem define a meta é o administrador, no próprio cartão do Painel.
Orçamento pode ser duplicado com um clique no botão Duplicar, nasce com validade de 15 dias e o sistema avisa quando está vencido ou vencendo, com botão para prorrogar a validade.
A ficha do cliente tem o histórico completo em linha do tempo: lead de origem, conversas, orçamentos, contratos, chamados, documentos, compromissos e tarefas em ordem de data.
O contrato pode ser assinado pelo celular: em Assinar pelo celular, o cliente desenha a assinatura com o dedo, confirma a declaração e o registro fica guardado e aparece no contrato e no documento. É assinatura eletrônica simples, sem certificado ICP-Brasil.`,
  },
  {
    title: "Exportação e backup (somente administrador)",
    roles: ADMIN,
    text: `
Exportação e backup é uma aba dentro do menu Usuários, restrita a administradores. Nela dá para baixar o backup completo do CRM em JSON e planilhas CSV por assunto (clientes, leads, orçamentos, contratos, chamados, financeiro e outros). O arquivo contém dados de clientes e do financeiro, então deve ser guardado em lugar seguro. Os arquivos anexados continuam no armazenamento do Supabase; no backup vão os registros deles.`,
  },

  {
    title: "Portal do cliente (gestão pela equipe)",
    roles: STAFF,
    text: `
No menu Portal do cliente a equipe gerencia o que cada cliente vê no painel dele. Filtrando por cliente, dá para criar o projeto e suas etapas (a fazer, em andamento, concluída, com previsão), enviar telas para o cliente aprovar ou pedir ajustes com comentário, conversar pelo chat do portal e programar retornos de manutenção, inclusive recorrentes: ao marcar um retorno como realizado, o próximo é programado automaticamente.
Os arquivos do projeto são enviados em Documentos, escolhendo o cliente, o projeto e marcando para disponibilizar no portal; sem essa marcação o cliente não enxerga o arquivo.
Na mesma tela ficam as indicações feitas pelos clientes no portal (com consentimento de quem indicou; a equipe acompanha a situação e pode transformar em lead), as respostas da pesquisa de satisfação da Garcia Digital com a média de estrelas, os aniversários próximos de quem autorizou a mensagem (com texto pronto para revisar e enviar no WhatsApp, marcando depois como enviada) e o mural de novidades publicado para todos os clientes, com link e data de expiração opcionais.
Os vídeos de treinamento do portal são links cadastrados somente pelo administrador; funcionário e cliente apenas assistem aos publicados. Nenhum conteúdo aparece no portal sem a equipe cadastrar e publicar.`,
  },
  // ---------- Somente administrador ----------
  {
    title: "Financeiro (somente administrador)",
    roles: ADMIN,
    text: `
O Financeiro é restrito a administradores e mostra as cobranças dos clientes e as contas a pagar da Garcia Digital, com indicadores de previsto, recebido e a receber no mês, total em atraso, receita recorrente mensal, contas a pagar e despesas pagas no mês, contas vencidas e saldo do mês. Dá para filtrar por mês e por situação: pendente, pago, em atraso ou cancelado. Para criar uma cobrança, escolhem-se cliente, descrição, valor e vencimento.
Cada cobrança em aberto tem Pix copia e cola e QR Pix gerados dentro do sistema com o valor preenchido, a partir da chave Pix, do nome e da cidade do recebedor cadastrados na Configuração do Pix, no fim da tela do Financeiro. Sem essa configuração, o sistema orienta cadastrar e não gera Pix nenhum. A mesma chave aparece nos orçamentos e contratos.
A régua de cobrança lista o que vence em até 7 dias e o que está em atraso, com lembrete pronto para enviar no WhatsApp do cliente (3 dias antes, no vencimento e com 3, 7, 15 e 30 dias de atraso); depois de enviar, marca-se como enviado para não repetir. Quem envia é sempre o administrador, revisando a mensagem.
Ao baixar um pagamento, o sistema gera o recibo da cobrança, que pode ser impresso, salvo em PDF, copiado ou enviado no WhatsApp. Se o desconto por pagamento antecipado estiver configurado (percentual e quantos dias antes do vencimento; 0 desliga), a baixa pode ser com desconto ou pelo valor cheio, e o desconto concedido fica registrado no recibo e no fluxo de caixa.
A tela ainda mostra o fluxo de caixa do mês por período (previsto, recebido, despesas previstas, despesas pagas e saldo acumulado), o ranking de inadimplência por cliente e a receita recorrente por cliente, somada dos contratos recorrentes ativos.
Na seção Contas a pagar ficam as despesas da Garcia Digital: cadastra-se descrição, fornecedor, categoria (aluguel, internet/telefone, ferramentas/assinaturas, marketing, impostos, transporte, material ou outros), valor e vencimento, com opção de recorrente mensal — ao marcar uma despesa recorrente como paga, a conta do mês seguinte é gerada automaticamente, sem duplicar. Dá para editar, cancelar, excluir, reabrir e marcar como paga informando data e forma de pagamento (Pix, boleto, cartão, transferência ou dinheiro), e filtrar por situação (a vencer, vencidas, pagas ou canceladas), categoria e busca. Os cartões do topo mostram contas a pagar no mês, despesas pagas no mês, contas vencidas, o que vence hoje e nos próximos 7 dias e o saldo do mês (recebido menos despesas pagas), que também entra no fluxo de caixa. Valores e vencimentos reais só existem se o administrador cadastrar; nunca invente uma despesa. Nos orçamentos, o parcelamento do total avulso é um cálculo simples sem juros, de 1 a 12 parcelas, e a mensalidade é cobrada à parte.`,
  },
  {
    title: "Dados da empresa (somente administrador)",
    roles: ADMIN,
    text: `
A tela de dados da empresa é restrita a administradores. Nela ficam o nome fantasia, a razão social, o CNPJ, a chave Pix, o endereço, a cidade, a UF, o e-mail e o telefone ou WhatsApp da Garcia Digital.
A chave Pix cadastrada ali aparece nos orçamentos, e os dados da empresa saem no cabeçalho dos orçamentos.
Na seção de quem assina os contratos ficam o representante, o CPF, o cargo e a cidade do foro. Esses dados identificam a Garcia Digital como contratada nos contratos.`,
  },
  {
    title: "Avaliações e usuários (somente administrador)",
    roles: ADMIN,
    text: `
Cada cliente pode ter uma avaliação interna, com nota de 0 a 100 e de 1 a 5 estrelas. Ela é confidencial: só administradores veem.
Novos usuários entram como funcionários. Só administradores alteram perfis de acesso.
Também são ações de administrador: criar e editar contratos e produtos, importar o catálogo, excluir leads e documentos e ver os indicadores financeiros do painel e dos relatórios.`,
  },
  {
    title: "Financeiro e avaliações (restritos)",
    roles: EMPLOYEE,
    text: `
O módulo Financeiro, a tela de dados da empresa e as avaliações internas de clientes são restritos a administradores. Criar e editar contratos e produtos também é tarefa de administrador; funcionários consultam essas telas.
Se a pessoa perguntar sobre esses recursos, diga com gentileza que eles são restritos e que um administrador pode ajudar. Não descreva o conteúdo deles.`,
  },

  // ---------- Cliente ----------
  {
    title: "Painel do cliente",
    roles: CLIENT,
    text: `
O cliente entra com o CPF ou o CNPJ e a senha que recebeu da Garcia Digital. Ele vê somente os próprios dados.
No painel ficam o projeto, as mensalidades, os contratos, os chamados e os documentos que a Garcia Digital liberou para ele.
O menu do painel tem Início, Meu projeto, Chat, Mensalidades, Novidades, Indicar e avaliar e Conta. No celular, a barra inferior traz Início, Projeto, Chat, Mensalidades e Conta.
Se o acesso não funcionar ou a senha tiver sido esquecida, o cliente deve falar com a Garcia Digital, que pode criar um novo acesso.`,
  },
  {
    title: "Mensalidades do cliente",
    roles: CLIENT,
    text: `
Na área de mensalidades do painel, o cliente acompanha os valores do contrato dele, com vencimentos e a situação de cada cobrança.
Se houver alguma dúvida sobre um valor ou vencimento específico, o cliente deve falar com a Garcia Digital, que confere o caso dele.`,
  },
  {
    title: "Chamados do cliente",
    roles: CLIENT,
    text: `
Para pedir ajuda, o cliente abre um novo chamado pelo painel e descreve o que precisa. O chamado recebe um protocolo, e o cliente acompanha o andamento no próprio painel.
Quanto mais detalhes o cliente escrever no chamado, mais fácil fica para a equipe entender e resolver.`,
  },
  {
    title: "Projeto, chat, novidades e indicação do cliente",
    roles: CLIENT,
    text: `
Em Meu projeto o cliente acompanha as etapas do projeto dele com o percentual concluído, baixa os arquivos liberados, vê os retornos de manutenção programados e aprova as telas que a Garcia Digital enviou, ou pede ajustes escrevendo o comentário.
No Chat ele conversa direto com a Garcia Digital pelo painel. Para suporte com protocolo, o caminho continua sendo abrir um chamado.
Em Novidades ficam os avisos da Garcia Digital e os treinamentos em vídeo publicados para os clientes.
Em Indicar e avaliar ele registra a indicação de uma empresa ou pessoa (confirmando que ela concorda com o contato), acompanha o andamento das indicações e responde à pesquisa de satisfação com estrelas e comentário.
Na Conta ele pode informar a data de nascimento e autorizar, se quiser, uma mensagem de aniversário.`,
  },
  {
    title: "Documentos e conta do cliente",
    roles: CLIENT,
    text: `
Os documentos que a Garcia Digital liberou para o cliente ficam disponíveis no painel dele para visualização e download. Documentos não liberados não aparecem.
Na área da conta, o cliente confere os dados do próprio acesso. Se precisar corrigir alguma informação ou trocar o acesso, ele deve falar com a Garcia Digital.`,
  },
];
