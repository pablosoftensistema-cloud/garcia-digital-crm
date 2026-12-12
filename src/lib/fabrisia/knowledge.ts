import type { FabrisiaRole } from "./session";

// Base de conhecimento da Fabrisia.
// Cada bloco diz quem pode receber aquela informação: a Fabrisia só usa o que o perfil
// de quem está conversando pode ver (cliente nunca recebe nada da equipe).
// Para ensinar algo novo a ela, edite este arquivo e publique.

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
Para falar com uma pessoa da equipe, o caminho é o contato direto com a Garcia Digital.`,
  },

  // ---------- Equipe (administrador e funcionário) ----------
  {
    title: "Menu e painel",
    roles: STAFF,
    text: `
No computador o menu fica na lateral; no celular, na barra inferior. A tela inicial é o painel com indicadores.
O sistema pode ser aberto no celular como um aplicativo.
Quando chegam pedidos de orçamento pelo formulário do site ou do Instagram que ainda não foram atendidos, aparece um aviso no menu de leads.`,
  },
  {
    title: "Clientes",
    roles: STAFF,
    text: `
Em Clientes ficam os cadastros e o histórico de cada cliente.
Para o cliente acessar o painel dele, abra a ficha do cliente e clique em "Criar acesso". O cliente precisa ter CPF ou CNPJ cadastrado. O sistema mostra o usuário (o CPF ou CNPJ) e uma senha provisória, uma única vez, com um botão para enviar pelo WhatsApp.`,
  },
  {
    title: "Leads",
    roles: STAFF,
    text: `
Leads são os possíveis clientes. Há um funil por estágio, o histórico de conversas de cada lead e a conversão do lead em cliente.
O formulário público de contato do site cria leads automaticamente.`,
  },
  {
    title: "Orçamentos",
    roles: STAFF,
    text: `
No orçamento escolhem-se os itens do catálogo de produtos e serviços. O orçamento gera um PDF para o cliente e um link público, que o cliente abre e baixa sem precisar de login.
Ao aprovar, registra-se a forma de pagamento: Pix, cartão ou dinheiro. Depois da aprovação o sistema gera o contrato.`,
  },
  {
    title: "Contratos",
    roles: STAFF,
    text: `
Contratos têm valores, vigência e situação, e geram as cobranças mensais.
Existe o contrato padrão por cliente: ele é preenchido com os dados do cliente, os produtos e os valores, e pode ser impresso ou salvo em PDF.
Funcionários consultam os contratos; só administradores alteram.`,
  },
  {
    title: "Chamados",
    roles: STAFF,
    text: `
Cada chamado tem protocolo, prioridade e responsável. A equipe pode escrever notas internas, que o cliente não vê.
O cliente abre e acompanha os chamados pelo painel dele.`,
  },
  {
    title: "Documentos",
    roles: STAFF,
    text: `
Documentos podem ser enviados e baixados com segurança. Há a opção de liberar um documento para o cliente ver no painel dele; sem essa liberação o cliente não o enxerga.`,
  },
  {
    title: "Agenda e relatórios",
    roles: STAFF,
    text: `A agenda guarda compromissos. Os relatórios mostram indicadores por mês.`,
  },
  {
    title: "Produtos e serviços",
    roles: STAFF,
    text: `O catálogo guarda os produtos e serviços com seus valores. Dá para importar o catálogo por uma planilha em formato CSV.`,
  },
  {
    title: "Importar contatos do celular",
    roles: STAFF,
    text: `Os contatos do celular, exportados em arquivo .vcf, podem ser importados como clientes ou como leads.`,
  },
  {
    title: "Mensagens pelo WhatsApp",
    roles: STAFF,
    text: `
O envio é assistido: o sistema abre cada conversa do WhatsApp com o texto já pronto e a pessoa só precisa tocar em enviar. As mensagens não saem sozinhas.`,
  },
  {
    title: "Meu perfil, empresa e apresentação",
    roles: STAFF,
    text: `
Em "Meu perfil" cada pessoa altera nome, cargo, telefone e senha. Existe também a tela de dados da empresa.
A apresentação dos serviços (sem valores) tem um link público que pode ser enviado a quem ainda não é cliente.`,
  },
  {
    title: "Financeiro e avaliações (somente administrador)",
    roles: ADMIN,
    text: `
O Financeiro mostra cobranças, pagamentos, atrasos e a receita recorrente. É restrito a administradores.
Cada cliente pode ter uma avaliação interna (nota de 0 a 100 e de 1 a 5 estrelas). Ela é confidencial: só administradores veem.
Novos usuários entram como funcionários. Só administradores alteram perfis de acesso.`,
  },
  {
    title: "Financeiro e avaliações (restritos)",
    roles: EMPLOYEE,
    text: `
O módulo Financeiro e as avaliações internas de clientes são restritos a administradores. Se a pessoa perguntar, diga com gentileza que esses recursos são restritos e que um administrador pode ajudar. Não descreva o conteúdo deles.`,
  },

  // ---------- Cliente ----------
  {
    title: "Painel do cliente",
    roles: CLIENT,
    text: `
O cliente entra com o CPF ou o CNPJ e a senha que recebeu da Garcia Digital. Ele vê somente os próprios dados.
No painel ficam as mensalidades, os contratos, os chamados e os documentos que a Garcia Digital liberou para ele.
O menu do painel tem Início, Mensalidades e Conta.
Se o acesso não funcionar ou a senha tiver sido esquecida, o cliente deve falar com a Garcia Digital, que pode criar um novo acesso.`,
  },
  {
    title: "Chamados do cliente",
    roles: CLIENT,
    text: `
Para pedir ajuda, o cliente abre um novo chamado pelo painel e descreve o que precisa. O chamado recebe um protocolo, e o cliente acompanha o andamento no próprio painel.`,
  },
];
