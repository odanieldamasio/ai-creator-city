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
  session: {
    dismiss: 'Entendi',
    unsavedChange:
      'Sua sessão terminou antes de a última alteração ser salva. Ela não foi aplicada: faça a alteração novamente.',
  },
} as const;

export type Messages = typeof messages;
