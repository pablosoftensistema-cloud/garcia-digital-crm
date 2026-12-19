// Item 90 — Site multilíngue simples (PT/EN/ES).
// Estrutura: dicionário por idioma + parseLang(?lang=). Hoje cobre a
// página de apresentação; novas páginas públicas reutilizam o mesmo
// padrão adicionando chaves aqui. Textos vindos do cadastro (catálogo,
// nome do negócio, base da Fabrisia) continuam como foram escritos, e a
// Fabrisia mantém voz/tom em português — limitação registrada no Lote 6.

export const LANGS = ["pt", "en", "es"] as const;
export type Lang = (typeof LANGS)[number];

export const LANG_LABELS: Record<Lang, string> = {
  pt: "Português",
  en: "English",
  es: "Español",
};

export function parseLang(v?: string | null): Lang {
  return LANGS.includes(v as Lang) ? (v as Lang) : "pt";
}

/** Monta o link da apresentação preservando nome/canal e trocando o idioma. */
export function presentationHref(lang: Lang, n?: string, o?: string | null) {
  const params = new URLSearchParams();
  if (lang !== "pt") params.set("lang", lang);
  if (n) params.set("n", n);
  if (o) params.set("o", o);
  const qs = params.toString();
  return qs ? `/apresentacao?${qs}` : "/apresentacao";
}

type ServiceText = { title: string; text: string };
type CardText = { title: string; text: string };

export type PresentationTexts = {
  heroTitle: string;
  heroSubtitle: string;
  whatsapp: string;
  buildPrompt: string;
  reserve: string;
  quote: string;
  whatWeDo: string;
  whatWeDoSub: string;
  from: string;
  perMonth: string;
  buildWithFabrisia: string;
  services: ServiceText[]; // mesma ordem dos ícones da página
  offerKicker: string;
  offerTitle: string;
  offerText: (price: string | null) => string;
  offerButton: string;
  calculatorTitle: string;
  calculatorSub: string;
  examplesTitle: string;
  examplesSub: string;
  examples: CardText[];
  demoButton: string;
  demoSub: string;
  benefits: CardText[];
  howTitle: string;
  steps: CardText[];
  compareTitle: string;
  compareSub: string;
  compare: [string, string][];
  checklistTitle: string;
  checklistText: string;
  checklistButton: string;
  faqTitle: string;
  faqs: { q: string; a: string }[];
  finalTitle: string;
  finalSub: string;
  leaveData: string;
  waMessage: string;
};

export const PRESENTATION: Record<Lang, PresentationTexts> = {
  pt: {
    heroTitle: "transformamos o seu negócio em presença digital que vende.",
    heroSubtitle: "Gestão, relacionamento e tecnologia em um só lugar.",
    whatsapp: "Chamar no WhatsApp",
    buildPrompt: "Montar o prompt do meu projeto",
    reserve: "Reserve 15 min com o Pablo",
    quote: "Pedir um orçamento",
    whatWeDo: "O que fazemos",
    whatWeDoSub: "Soluções digitais completas para pequenas e médias empresas e profissionais.",
    from: "a partir de",
    perMonth: "/mês",
    buildWithFabrisia: "Montar meu projeto com a Fabrisia",
    services: [
      { title: "Sites profissionais", text: "Site institucional ou empresarial completo, rápido, bonito e pronto para ser encontrado no Google." },
      { title: "Landing pages", text: "Páginas focadas em um único objetivo: transformar visitantes em contatos e clientes." },
      { title: "Lojas virtuais", text: "Venda pela internet 24 horas por dia, do modelo básico ao personalizado." },
      { title: "Aplicativos", text: "Do aplicativo simples ao completo, com banco de dados, para Android e iPhone." },
      { title: "Identidade visual", text: "Logotipo, manual de marca e artes para redes sociais com a cara profissional do seu negócio." },
      { title: "Manutenção e suporte", text: "Seu site sempre no ar, atualizado e seguro, com quem entende do assunto." },
    ],
    offerKicker: "Oferta de entrada",
    offerTitle: "Sua primeira página em 7 dias",
    offerText: (price) =>
      `Uma landing page simples e profissional para o seu negócio começar a receber contatos, ${price ? `a partir de ${price}` : "com valor do catálogo"}, pronta em até 7 dias úteis após o envio do conteúdo (textos, fotos e logotipo). Valor final confirmado na proposta, conforme o escopo.`,
    offerButton: "Quero minha página em 7 dias",
    calculatorTitle: "Quanto custa o seu projeto?",
    calculatorSub: "Monte sua estimativa com os valores reais do nosso catálogo e envie para a Fabrisia.",
    examplesTitle: "Exemplos do que criamos",
    examplesSub: "Cada projeto nasce de uma conversa: você conta o que quer, a Fabrisia monta o prompt completo e a Garcia Digital executa exatamente a partir dele.",
    examples: [
      { title: "Papelaria que recebe pedidos pelo WhatsApp", text: "Landing page com catálogo simples e botão direto para o WhatsApp da loja." },
      { title: "Clínica com agendamento online", text: "Site profissional com serviços, equipe e pedido de consulta em poucos toques." },
      { title: "Loja vendendo 24 horas", text: "Loja virtual com produtos, pagamento e gestão de pedidos em um só lugar." },
      { title: "Empresa organizada com o Garcia CRM", text: "Clientes, negociações, orçamentos, contratos e cobranças sob controle, com portal do cliente." },
    ],
    demoButton: "Testar a demonstração no celular",
    demoSub: "Agendamento, loja, landing page e CRM funcionando para você tocar.",
    benefits: [
      { title: "Orçamento claro", text: "Valores do catálogo informados na conversa, sem surpresas na proposta." },
      { title: "Você aprova cada etapa", text: "Mostramos o andamento e só publicamos com a sua aprovação." },
      { title: "Suporte de verdade", text: "Depois da entrega, seguimos ao seu lado com manutenção e suporte." },
    ],
    howTitle: "Como trabalhamos",
    steps: [
      { title: "Conversa", text: "Entendemos o seu negócio e o que você precisa." },
      { title: "Proposta", text: "Você recebe um orçamento claro, sem surpresas." },
      { title: "Criação", text: "Desenvolvemos e mostramos o andamento para aprovação." },
      { title: "Entrega e suporte", text: "Publicamos tudo e seguimos ao seu lado." },
    ],
    compareTitle: "Site comum x Garcia Digital",
    compareSub: "Não é só uma página bonita: é uma página que capta, registra e organiza os seus clientes.",
    compare: [
      ["Página bonita, mas ninguém sabe quem visitou", "Visitante conversa com a Fabrisia e vira contato registrado no CRM"],
      ["Cliente precisa ligar ou esperar resposta", "Agendamento online e WhatsApp direto, a qualquer hora"],
      ["Contatos perdidos nas conversas", "Funil de leads com origem, prompt do projeto e histórico"],
      ["Preço só depois de muita conversa", "Valores do catálogo na página e no calculador, sem surpresa"],
      ["Entregou e sumiu", "Manutenção, suporte e portal do cliente depois da entrega"],
    ],
    checklistTitle: "Seu negócio está pronto para vender online?",
    checklistText: "Faça o checklist gratuito de 8 pontos e descubra em 2 minutos o que falta para vender pela internet.",
    checklistButton: "Fazer o checklist gratuito",
    faqTitle: "Dúvidas frequentes",
    faqs: [
      { q: "Como começo um projeto com a Garcia Digital?", a: "Conte sua ideia para a Fabrisia aqui nesta página. Ela entende o que você quer, faz as perguntas que faltarem e monta o prompt completo do seu projeto. Se você aceitar, o prompt fica salvo no seu cadastro e a Garcia Digital começa exatamente a partir dele." },
      { q: "Quanto custa um site, uma loja ou um aplicativo?", a: "Os valores de referência estão no catálogo da Garcia Digital e a Fabrisia informa na conversa. O valor final depende do escopo do projeto e é confirmado na proposta, sem surpresas." },
      { q: "Vocês negociam valores?", a: "A negociação é feita diretamente com a Garcia Digital. A Fabrisia informa os valores do catálogo e deixa seu contato pronto para a equipe conversar com você." },
      { q: "O que é o Garcia CRM?", a: "É o sistema da Garcia Digital para organizar clientes, negociações, orçamentos, contratos, chamados, documentos e cobranças. Pelo painel do cliente você acompanha mensalidades, contratos, chamados e documentos liberados." },
      { q: "Preciso já ter logotipo, textos e fotos?", a: "Não. Se ainda não tiver, a Garcia Digital cria a identidade visual e ajuda com o conteúdo. No prompt do projeto a Fabrisia registra o que você já tem e o que falta." },
    ],
    finalTitle: "Vamos conversar sobre o seu projeto?",
    finalSub: "Fale com a gente e receba um orçamento sem compromisso.",
    leaveData: "Deixar meus dados",
    waMessage: "Olá! Vi a apresentação da Garcia Digital e gostaria de conversar.",
  },
  en: {
    heroTitle: "we turn your business into a digital presence that sells.",
    heroSubtitle: "Management, relationships and technology in one place.",
    whatsapp: "Chat on WhatsApp",
    buildPrompt: "Build my project prompt",
    reserve: "Book 15 min with Pablo",
    quote: "Request a quote",
    whatWeDo: "What we do",
    whatWeDoSub: "Complete digital solutions for small and medium businesses and professionals.",
    from: "starting at",
    perMonth: "/month",
    buildWithFabrisia: "Build my project with Fabrisia",
    services: [
      { title: "Professional websites", text: "A complete institutional or business website: fast, beautiful and ready to be found on Google." },
      { title: "Landing pages", text: "Pages focused on a single goal: turning visitors into contacts and customers." },
      { title: "Online stores", text: "Sell online 24 hours a day, from the basic model to a fully custom one." },
      { title: "Apps", text: "From a simple app to a complete one with a database, for Android and iPhone." },
      { title: "Visual identity", text: "Logo, brand manual and social media artwork with your business's professional look." },
      { title: "Maintenance and support", text: "Your website always online, updated and secure, with people who know the subject." },
    ],
    offerKicker: "Starter offer",
    offerTitle: "Your first page in 7 days",
    offerText: (price) =>
      `A simple, professional landing page so your business can start receiving contacts, ${price ? `starting at ${price}` : "at the catalog price"}, ready within 7 business days after you send the content (texts, photos and logo). Final price confirmed in the proposal, according to scope.`,
    offerButton: "I want my page in 7 days",
    calculatorTitle: "How much does your project cost?",
    calculatorSub: "Build your estimate with the real prices from our catalog and send it to Fabrisia.",
    examplesTitle: "Examples of what we create",
    examplesSub: "Every project starts with a conversation: you tell us what you want, Fabrisia builds the complete prompt and Garcia Digital executes exactly from it.",
    examples: [
      { title: "Stationery store taking WhatsApp orders", text: "Landing page with a simple catalog and a direct button to the store's WhatsApp." },
      { title: "Clinic with online booking", text: "Professional website with services, team and appointment requests in a few taps." },
      { title: "Store selling 24 hours", text: "Online store with products, payment and order management in one place." },
      { title: "Business organized with Garcia CRM", text: "Customers, deals, quotes, contracts and billing under control, with a client portal." },
    ],
    demoButton: "Try the demo on your phone",
    demoSub: "Booking, store, landing page and CRM working for you to tap through.",
    benefits: [
      { title: "Clear quote", text: "Catalog prices shared in the conversation, no surprises in the proposal." },
      { title: "You approve every step", text: "We show the progress and only publish with your approval." },
      { title: "Real support", text: "After delivery, we stay by your side with maintenance and support." },
    ],
    howTitle: "How we work",
    steps: [
      { title: "Conversation", text: "We understand your business and what you need." },
      { title: "Proposal", text: "You receive a clear quote, with no surprises." },
      { title: "Creation", text: "We build it and show the progress for approval." },
      { title: "Delivery and support", text: "We publish everything and stay by your side." },
    ],
    compareTitle: "Ordinary website vs Garcia Digital",
    compareSub: "It's not just a pretty page: it's a page that captures, records and organizes your customers.",
    compare: [
      ["Pretty page, but nobody knows who visited", "Visitors talk to Fabrisia and become contacts recorded in the CRM"],
      ["Customers must call or wait for a reply", "Online booking and direct WhatsApp, at any time"],
      ["Contacts lost in conversations", "Lead funnel with source, project prompt and history"],
      ["Price only after a long conversation", "Catalog prices on the page and in the calculator, no surprises"],
      ["Delivered and disappeared", "Maintenance, support and client portal after delivery"],
    ],
    checklistTitle: "Is your business ready to sell online?",
    checklistText: "Take the free 8-point checklist and find out in 2 minutes what's missing to sell on the internet.",
    checklistButton: "Take the free checklist",
    faqTitle: "Frequently asked questions",
    faqs: [
      { q: "How do I start a project with Garcia Digital?", a: "Tell Fabrisia your idea right on this page. She understands what you want, asks the missing questions and builds the complete prompt for your project. If you accept it, the prompt is saved to your record and Garcia Digital starts exactly from it." },
      { q: "How much does a website, store or app cost?", a: "Reference prices are in the Garcia Digital catalog and Fabrisia shares them in the conversation. The final price depends on the project scope and is confirmed in the proposal, with no surprises." },
      { q: "Do you negotiate prices?", a: "Negotiation is done directly with Garcia Digital. Fabrisia shares the catalog prices and gets your contact ready for the team to talk to you." },
      { q: "What is Garcia CRM?", a: "It's Garcia Digital's system to organize customers, deals, quotes, contracts, support tickets, documents and billing. In the client panel you follow subscriptions, contracts, tickets and released documents." },
      { q: "Do I need a logo, texts and photos already?", a: "No. If you don't have them yet, Garcia Digital creates the visual identity and helps with the content. In the project prompt, Fabrisia records what you already have and what's missing." },
    ],
    finalTitle: "Shall we talk about your project?",
    finalSub: "Talk to us and receive a no-obligation quote.",
    leaveData: "Leave my details",
    waMessage: "Hello! I saw Garcia Digital's presentation and would like to talk.",
  },
  es: {
    heroTitle: "transformamos tu negocio en una presencia digital que vende.",
    heroSubtitle: "Gestión, relaciones y tecnología en un solo lugar.",
    whatsapp: "Hablar por WhatsApp",
    buildPrompt: "Armar el prompt de mi proyecto",
    reserve: "Reserva 15 min con Pablo",
    quote: "Pedir un presupuesto",
    whatWeDo: "Qué hacemos",
    whatWeDoSub: "Soluciones digitales completas para pequeñas y medianas empresas y profesionales.",
    from: "desde",
    perMonth: "/mes",
    buildWithFabrisia: "Armar mi proyecto con Fabrisia",
    services: [
      { title: "Sitios profesionales", text: "Sitio institucional o empresarial completo, rápido, bonito y listo para encontrarse en Google." },
      { title: "Landing pages", text: "Páginas enfocadas en un único objetivo: convertir visitantes en contactos y clientes." },
      { title: "Tiendas virtuales", text: "Vende por internet las 24 horas, del modelo básico al personalizado." },
      { title: "Aplicaciones", text: "De la aplicación simple a la completa, con base de datos, para Android y iPhone." },
      { title: "Identidad visual", text: "Logotipo, manual de marca y artes para redes sociales con la imagen profesional de tu negocio." },
      { title: "Mantenimiento y soporte", text: "Tu sitio siempre en línea, actualizado y seguro, con quien entiende del tema." },
    ],
    offerKicker: "Oferta de entrada",
    offerTitle: "Tu primera página en 7 días",
    offerText: (price) =>
      `Una landing page simple y profesional para que tu negocio empiece a recibir contactos, ${price ? `desde ${price}` : "con valor del catálogo"}, lista en hasta 7 días hábiles después del envío del contenido (textos, fotos y logotipo). Valor final confirmado en la propuesta, según el alcance.`,
    offerButton: "Quiero mi página en 7 días",
    calculatorTitle: "¿Cuánto cuesta tu proyecto?",
    calculatorSub: "Arma tu estimación con los valores reales de nuestro catálogo y envíala a Fabrisia.",
    examplesTitle: "Ejemplos de lo que creamos",
    examplesSub: "Cada proyecto nace de una conversación: cuentas lo que quieres, Fabrisia arma el prompt completo y Garcia Digital ejecuta exactamente desde ahí.",
    examples: [
      { title: "Papelería que recibe pedidos por WhatsApp", text: "Landing page con catálogo simple y botón directo al WhatsApp de la tienda." },
      { title: "Clínica con reserva en línea", text: "Sitio profesional con servicios, equipo y solicitud de consulta en pocos toques." },
      { title: "Tienda vendiendo 24 horas", text: "Tienda virtual con productos, pago y gestión de pedidos en un solo lugar." },
      { title: "Empresa organizada con Garcia CRM", text: "Clientes, negociaciones, presupuestos, contratos y cobros bajo control, con portal del cliente." },
    ],
    demoButton: "Probar la demostración en el celular",
    demoSub: "Reservas, tienda, landing page y CRM funcionando para que los pruebes.",
    benefits: [
      { title: "Presupuesto claro", text: "Valores del catálogo informados en la conversación, sin sorpresas en la propuesta." },
      { title: "Apruebas cada etapa", text: "Mostramos el avance y solo publicamos con tu aprobación." },
      { title: "Soporte de verdad", text: "Después de la entrega, seguimos a tu lado con mantenimiento y soporte." },
    ],
    howTitle: "Cómo trabajamos",
    steps: [
      { title: "Conversación", text: "Entendemos tu negocio y lo que necesitas." },
      { title: "Propuesta", text: "Recibes un presupuesto claro, sin sorpresas." },
      { title: "Creación", text: "Desarrollamos y mostramos el avance para aprobación." },
      { title: "Entrega y soporte", text: "Publicamos todo y seguimos a tu lado." },
    ],
    compareTitle: "Sitio común x Garcia Digital",
    compareSub: "No es solo una página bonita: es una página que capta, registra y organiza a tus clientes.",
    compare: [
      ["Página bonita, pero nadie sabe quién visitó", "El visitante conversa con Fabrisia y se convierte en contacto registrado en el CRM"],
      ["El cliente tiene que llamar o esperar respuesta", "Reserva en línea y WhatsApp directo, a cualquier hora"],
      ["Contactos perdidos en las conversaciones", "Embudo de leads con origen, prompt del proyecto e historial"],
      ["Precio solo después de mucha conversación", "Valores del catálogo en la página y en la calculadora, sin sorpresas"],
      ["Entregó y desapareció", "Mantenimiento, soporte y portal del cliente después de la entrega"],
    ],
    checklistTitle: "¿Tu negocio está listo para vender en línea?",
    checklistText: "Haz el checklist gratuito de 8 puntos y descubre en 2 minutos qué falta para vender por internet.",
    checklistButton: "Hacer el checklist gratuito",
    faqTitle: "Preguntas frecuentes",
    faqs: [
      { q: "¿Cómo empiezo un proyecto con Garcia Digital?", a: "Cuenta tu idea a Fabrisia aquí en esta página. Ella entiende lo que quieres, hace las preguntas que falten y arma el prompt completo de tu proyecto. Si lo aceptas, el prompt queda guardado en tu registro y Garcia Digital empieza exactamente desde ahí." },
      { q: "¿Cuánto cuesta un sitio, una tienda o una aplicación?", a: "Los valores de referencia están en el catálogo de Garcia Digital y Fabrisia los informa en la conversación. El valor final depende del alcance del proyecto y se confirma en la propuesta, sin sorpresas." },
      { q: "¿Negocian los valores?", a: "La negociación se hace directamente con Garcia Digital. Fabrisia informa los valores del catálogo y deja tu contacto listo para que el equipo converse contigo." },
      { q: "¿Qué es Garcia CRM?", a: "Es el sistema de Garcia Digital para organizar clientes, negociaciones, presupuestos, contratos, tickets de soporte, documentos y cobros. En el panel del cliente sigues mensualidades, contratos, tickets y documentos liberados." },
      { q: "¿Necesito ya tener logotipo, textos y fotos?", a: "No. Si aún no los tienes, Garcia Digital crea la identidad visual y ayuda con el contenido. En el prompt del proyecto Fabrisia registra lo que ya tienes y lo que falta." },
    ],
    finalTitle: "¿Conversamos sobre tu proyecto?",
    finalSub: "Habla con nosotros y recibe un presupuesto sin compromiso.",
    leaveData: "Dejar mis datos",
    waMessage: "¡Hola! Vi la presentación de Garcia Digital y me gustaría conversar.",
  },
};
