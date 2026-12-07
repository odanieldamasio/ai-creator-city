/**
 * Every user-visible string of the web app, in Brazilian Portuguese (spec FR-042). Components
 * never hard-code interface text: they read it from here, so another language can be added later
 * by providing another object of the same shape.
 *
 * Later tasks add their own sections (sign-in, city, companies, ...).
 */
export const messages = {
  app: {
    name: 'AI Creator City',
  },
  states: {
    loading: 'Carregando…',
    empty: 'Nada por aqui ainda.',
    error: {
      title: 'Algo deu errado',
      description: 'Não foi possível carregar estas informações.',
      retry: 'Tentar novamente',
    },
    unavailable: {
      title: 'Serviço indisponível',
      description:
        'O serviço não está respondendo no momento. Tente novamente em alguns instantes.',
    },
    notAvailableYet: {
      title: 'Ainda não disponível',
      description: (section: string) => `A seção “${section}” ainda não está disponível.`,
    },
  },
  errors: {
    validation: 'Alguns campos estão inválidos. Revise e tente novamente.',
    unauthorized: 'Sua sessão terminou. Entre novamente para continuar.',
    forbidden: 'Esta ação não é permitida.',
    notFound: 'Não encontramos o que você procurava.',
    conflict: 'Estas informações mudaram desde que você as abriu. Recarregue e tente novamente.',
    tooManyRequests: 'Muitas tentativas. Aguarde um pouco e tente novamente.',
    payloadTooLarge: 'O arquivo enviado é grande demais.',
    unsupportedMediaType: 'Este tipo de arquivo não é aceito.',
    network: 'Sem conexão com o servidor. Verifique sua internet e tente novamente.',
    unexpected: 'Ocorreu um erro inesperado. Tente novamente.',
  },
  signIn: {
    title: 'Entrar',
    description: 'Entre com a conta de dono desta cidade.',
    email: 'E-mail',
    password: 'Senha',
    submit: 'Entrar',
    submitting: 'Entrando…',
    invalidCredentials: 'E-mail ou senha incorretos.',
    invalidInput: 'Informe um e-mail válido e a senha.',
    blocked: (time: string) =>
      `Muitas tentativas sem sucesso. Por segurança, o acesso com este e-mail está bloqueado até ${time}.`,
  },
  shell: {
    signOut: 'Sair',
    signingOut: 'Saindo…',
    mainNavigation: 'Navegação principal',
    city: 'Cidade',
    companies: 'Empresas',
  },
  city: {
    title: 'Sua cidade',
    regionLabel: 'Mapa da cidade',
    keyboardHint: 'Use as setas para percorrer os prédios e Enter para abrir uma empresa.',
    status: { ACTIVE: 'Ativa', PAUSED: 'Pausada' },
    buildingLabel: (name: string, status: string) => `${name}, ${status}`,
    empty: {
      title: 'Sua cidade ainda está vazia',
      description:
        'Cada empresa de conteúdo vira um prédio na cidade. Crie a primeira empresa para começar.',
    },
    overview: {
      title: 'Visão geral',
      active: 'Ativas',
      paused: 'Pausadas',
      archived: 'Arquivadas',
      production: 'Produção',
    },
    loading: 'Carregando a cidade…',
    error: 'Não foi possível carregar a cidade.',
  },
  catalog: {
    themes: { default: 'Clássico', ocean: 'Oceano', forest: 'Floresta', sunset: 'Pôr do sol' },
    buildingVariants: { default: 'Sobrado', tower: 'Torre', studio: 'Estúdio' },
    platforms: {
      YOUTUBE: 'YouTube',
      INSTAGRAM: 'Instagram',
      TIKTOK: 'TikTok',
      FACEBOOK: 'Facebook',
      X: 'X',
      OTHER: 'Outra',
    },
    periods: { DAY: 'por dia', WEEK: 'por semana', MONTH: 'por mês' },
  },
  companies: {
    listTitle: 'Empresas',
    listDescription: 'Todas as empresas ativas e pausadas da cidade, em ordem alfabética.',
    newCompany: 'Nova empresa',
    loadMore: 'Carregar mais',
    loadingList: 'Carregando empresas…',
    listError: 'Não foi possível carregar as empresas.',
    emptyList: 'Nenhuma empresa ainda',
    columns: { name: 'Nome', brand: 'Marca', status: 'Status', plot: 'Lote' },
    status: { ACTIVE: 'Ativa', PAUSED: 'Pausada', ARCHIVED: 'Arquivada' },
    createTitle: 'Nova empresa',
    createDescription:
      'Só o nome é obrigatório. A empresa ganha um prédio no próximo lote livre da cidade.',
    cancel: 'Cancelar',
  },
  companyForm: {
    sections: {
      identity: 'Identificação',
      brand: 'Marca',
      content: 'Conteúdo',
      objectives: 'Objetivos de publicação',
      city: 'Na cidade',
    },
    required: '(obrigatório)',
    name: 'Nome',
    description: 'Descrição',
    brandDisplayName: 'Nome de exibição da marca',
    brandTheme: 'Tema visual',
    contentNiche: 'Nicho de conteúdo',
    targetAudience: 'Público-alvo',
    locale: 'Idioma',
    localeHint: 'Código de idioma, por exemplo pt-BR ou en-US.',
    primaryPlatform: 'Plataforma principal',
    primaryPlatformHint: 'Apenas informativo: nenhuma conta é conectada.',
    noPlatform: 'Nenhuma',
    contentFormats: 'Formatos de conteúdo',
    contentFormatsHint: 'Separe por vírgulas, por exemplo: YouTube Shorts, Reels. Até 10.',
    frequencyCount: 'Frequência desejada (quantidade)',
    frequencyPeriod: 'Período',
    noPeriod: 'Selecione',
    publicationNotes: 'Observações de publicação',
    objectivesHint: 'Informativo: nada é publicado automaticamente.',
    buildingVariant: 'Estilo do prédio',
    automaticVariant: 'Automático',
    initialStatus: 'Status inicial',
    submit: 'Criar empresa',
    submitting: 'Criando…',
    summary: (count: number) =>
      count === 1 ? 'Corrija 1 campo para continuar.' : `Corrija ${count} campos para continuar.`,
    errors: {
      name: 'Informe um nome de 2 a 80 caracteres.',
      nameTaken: 'Já existe uma empresa com este nome na cidade (arquivadas incluídas).',
      description: 'Use no máximo 1.000 caracteres.',
      brandDisplayName: 'Use no máximo 80 caracteres.',
      brandTheme: 'Escolha um dos temas da lista.',
      contentNiche: 'Use no máximo 120 caracteres.',
      targetAudience: 'Use no máximo 500 caracteres.',
      locale: 'Informe um código de idioma válido, por exemplo pt-BR.',
      primaryPlatform: 'Escolha uma das plataformas da lista.',
      contentFormats: 'Informe até 10 formatos, cada um com até 40 caracteres.',
      frequencyCount: 'Informe um número inteiro de 1 a 100.',
      frequencyPeriod: 'Escolha o período da frequência.',
      publicationNotes: 'Use no máximo 500 caracteres.',
      buildingVariant: 'Escolha um dos estilos da lista.',
      initialStatus: 'Escolha ativa ou pausada.',
      unknown: 'Valor inválido.',
    },
  },
  session: {
    dismiss: 'Entendi',
    unsavedChange:
      'Sua sessão terminou antes de a última alteração ser salva. Ela não foi aplicada: faça a alteração novamente.',
  },
} as const;

export type Messages = typeof messages;
