export const swaggerDocument = {
    openapi: '3.0.3',
    info: {
        title: 'Raízes do Nordeste API',
        description: 'API RESTful em camadas para gestão multicanal (APP, TOTEM, BALCAO, PICKUP, WEB) da rede Raízes do Nordeste, com controle corrente de estoque por unidade, autenticação JWT, conformidade LGPD, auditoria e Gateway de Pagamento Mock.',
        version: '1.0.0'
    },
    servers: [
        {
            url: 'http://localhost:3000',
            description: 'Servidor Local de Desenvolvimento',
        },
    ],
    components: {
        securitySchemes: {
            bearerAuth: {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT',
                description: 'Token de autenticação JWTInserir no header: Authorization: Bearer <token>',
            },
        },
        schemas: {
            ErroPadrao: {
                type: 'object',
                properties: {
                    timestamp: { type: 'string', example: '2026-12-03T23:00:00.000Z' },
                    status: { type: 'number', example: 400 },
                    erro: { type: 'string', example: 'Requisição inválida' },
                    path: { type: 'string', example: '/api/v1/produtos' },
                    message: { type: 'string', example: 'Recurso solicitado não existe.' },
                },

            },
        },
    },
    paths: {
        '/health': {
            get: {
                tags: ['Sistema'],
                summary: 'Verificar saúde da API (Healthcheck)',
                responses: {
                    '200': {
                        description: 'API funcionando corretamente',
                    },
                },
            },
        },
        '/auth/login': {
            post: {
                tags: ['Autenticação'],
                summary: 'Autenticar usuário e gerar Token JWT',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['email', 'senha'],
                                properties: {
                                    email: {
                                        type: 'string',
                                        example: 'admin@raizes.com',
                                        description: 'E-mail do usuário'
                                    },
                                    senha: {
                                        type: 'string',
                                        example: '123456',
                                        description: 'Senha do usuário'
                                    },
                                },
                            },
                        },
                    },
                    responses: {
                        '200': {
                            description: 'Login realizado com sucesso',
                        },
                        400: {
                            description: 'Dados inválidos (Zod)',
                        },
                        '401': {
                            description: 'Credenciais inválidas',
                        },
                    },
                },
            },
        },
        '/usuarios': {
            post: {
                tags: ['Usuários & LGPD'],
                summary: 'Cadastrar novo usuário com consentimento LGPG obrigatório',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['nome', 'email', 'senha', 'consentimentoLGPD'],
                                properties: {
                                    nome: {
                                        type: 'string',
                                        example: 'João da Silva',
                                        description: 'Nome do usuário'
                                    },
                                    email: {
                                        type: 'string',
                                        example: 'maria@raizes.com',
                                        description: 'E-mail do usuário',
                                    },
                                    senha: {
                                        type: 'string',
                                        example: '123456',
                                        description: 'Senha do usuário'
                                    },
                                    perfil: {
                                        type: 'string',
                                        enum: ['ADMIN', 'GERENTE', 'ATENDENTE', 'CLIENTE'],
                                        example: 'CLIENTE',
                                        description: 'Perfil do usuário'
                                    },
                                    consentimentoLGPD: {
                                        type: 'boolean',
                                        example: true,
                                        description: 'Consentimento LGPD'
                                    },
                                },
                            },
                        },
                    },
                    responses: {
                        '201': {
                            description: 'Usuário cadastrado com sucesso',
                        },
                        400: {
                            description: 'Falha de validação ou consentimento LGPD ausente',
                        },
                        '409': {
                            description: 'E-mail já cadastrado',
                        },
                    },
                },
            },
        },
        '/auth/me': {
            get: {
                tags: ['Autenticação'],
                summary: 'Obter perfil do usuário autenticado',
                security: [{ bearerAuth: [] }],
                responses: {
                    '200': {
                        description: 'Perfil do usuário retornado com sucesso',
                    },
                    '401': {
                        description: 'Token inválido ou expirado',
                    },
                },
            },
        },
        '/unidades': {
            get: {
                tags: ['Unidades'],
                summary: 'Listar unidades',
                responses: {
                    '200': {
                        description: 'Unidades listadas com sucesso',
                    },
                },
            },
        },
        '/produtos': {
            get: {
                tags: ['Cardápio'],
                summary: 'Listar produtos ativos do cardápio (com filtro opcional por categoria)',
                parameters: [
                    {
                        name: 'categoria',
                        in: 'query',
                        required: false,
                        schema: {
                            type: 'string',
                            example: 'CUSCUZ',
                        },
                    },
                ],
                responses: {
                    '200': {
                        description: 'Produtos listados com sucesso',
                    },
                },
            },
        },
        '/estoque/unidade/{unidadeId}': {
            get: {
                tags: ['Estoque'],
                summary: 'Consultar saldo de estoque por unidade (com alerta de baixoEstoque e indisponivel)',
                parameters: [
                    {
                        name: 'unidadeId',
                        in: 'path',
                        required: true,
                        schema: {
                            type: 'integer',
                            example: 2,
                        },
                    },
                ],
                responses: {
                    200: {
                        description: 'Saldo de estoque da unidade',
                    },
                    400: {
                        description: 'ID de unidade inválido.',
                    },
                    404: {
                        description: 'Unidade não encontrada.',
                    },
                },
            },
        },
        '/estoque/movimentacao': {
            post: {
                tags: ['Estoque'],
                summary: 'Registrar entrada/saída manual de estoque (ADMIN / GERENTE)',
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['unidadeId', 'produtoId', 'tipo', 'quantidade'],
                                properties: {
                                    unidadeId: {
                                        type: 'integer',
                                        example: '2',
                                    },
                                    produtoId: {
                                        type: 'integer',
                                        example: '1',
                                    },
                                    tipo: {
                                        type: 'string',
                                        enum: ['ENTRADA', 'SAIDA'],
                                        example: 'ENTRADA',
                                    },
                                    quantidade: {
                                        type: 'integer',
                                        example: '10',
                                    },
                                },
                            },
                        },
                    },
                },
                responses: {
                    200: {
                        description: 'Estoque movimentado e log de auditoria registrado',
                    },
                    401: {
                        description: 'Não autenticado',
                    },
                    403: {
                        description: 'Perfil sem permissão (exige ADMIN ou GERENTE)',
                    },
                    404: {
                        description: 'Registro de estoque não encontrado',
                    },
                    409: {
                        description: 'Saldo insuficiente para saída',
                    },
                },

            },
        },
        '/pedidos': {
            post: {
                tags: ['Pedidos'],
                summary: 'Criar pedido multicanal (canalPedido obrigatório) com baixa atômica de estoque',
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['unidadeId', 'canalPedido', 'itens'],
                                properties: {
                                    unidadeId: {
                                        type: 'integer',
                                        example: '2',
                                    },
                                    canalPedido: {
                                        type: 'string',
                                        enum: ['APP', 'TOTEM', 'BALCAO', 'PICKUP', 'WEB'],
                                        example: 'WEB',
                                    },
                                    observacoes: { type: 'string', example: 'Sem cebola, por favor.' },
                                    itens: {
                                        type: 'array',
                                        items: {
                                            type: 'object',
                                            required: ['produtoId', 'quantidade'],
                                            properties: {
                                                produtoId: {
                                                    type: 'integer',
                                                    example: '1',
                                                },
                                                quantidade: {
                                                    type: 'integer',
                                                    example: '2',
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
                responses: {
                    201: {
                        description: 'Pedido criado com sucesso (AGUARDANDO_PAGAMENTO)',
                    },
                    400: {
                        description: 'Erro de validação (canalPedido ausente ou inválido)',
                    },
                    401: {
                        description: 'Token ausente ou inválido',
                    },
                    404: {
                        description: 'Unidade ou produto não encontrado',
                    },
                    409: {
                        description: 'Estoque insuficiente na filial selecionada',
                    },
                },
            },
            get: {
                tags: ['Pedidos & Multicanalidade'],
                summary: 'Listar pedidos com filtros por canalPedido, status e unidadeId',
                security: [{ bearerAuth: [] }],
                parameters: [
                    {
                        name: 'canalPedido',
                        in: 'query',
                        required: false,
                        schema: {
                            type: 'string',
                            enum: ['APP', 'TOTEM', 'BALCAO', 'PICKUP', 'WEB'],
                            example: 'APP',
                        },
                    },
                    {
                        name: 'status',
                        in: 'query',
                        required: false,
                        schema: {
                            type: 'string',
                            example: 'AGUARDANDO_PAGAMENTO'
                        },
                    },
                    {
                        name: 'unidadeId',
                        in: 'query',
                        required: false,
                        schema: {
                            type: 'integer',
                            example: '2'
                        }
                    }
                ],
                responses: {
                    200: {
                        description: 'Lista de pedidos filtrados',
                    },
                    401: {
                        description: 'Não autenticado'
                    },
                },
            },
        },

        '/pedidos/{id}': {
            get: {
                tags: ['Pedidos & Multicanalidade'],
                summary: 'Detalhes de um pedido específico',
                security: [{ bearerAuth: [] }],
                parameters: [
                    {
                        name: 'id',
                        in: 'path',
                        required: true,
                        schema: {
                            type: 'integer',
                            example: '1'
                        }
                    }
                ],
                responses: {
                    200: {
                        description: 'Detalhes do pedido'
                    },
                    401: {
                        description: 'Não autenticado'
                    },
                    404: {
                        description: 'Pedido não encontrado'
                    },
                },
            },
        },
        '/pedidos/{id}/pagamento-mock': {
            post: {
                tags: ['Pedidos & Multicanalidade'],
                summary: 'Simular pagamento de um pedido via Gateway Mock',
                security: [{ bearerAuth: [] }],
                parameters: [
                    {
                        name: 'id',
                        in: 'path',
                        required: true,
                        schema: {
                            type: 'integer',
                            example: '1'
                        },
                    },
                ],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    metodo: {
                                        type: 'string',
                                        enum: ['MOCK_CARTAO', 'MOCK_PIX'],
                                        example: 'MOCK_CARTAO'
                                    },
                                    autorizar: {
                                        type: 'boolean',
                                        example: true
                                    },
                                },
                            },
                        },
                    },
                },
                responses: {
                    200: {
                        description: 'Pagamento mock aprovado e pedido atualizado para PAGO'
                    },
                    400: {
                        description: 'Pagamento mock recusado pela operadora simulada'
                    },
                    401: {
                        description: 'Não autenticado'
                    },
                    404: {
                        description: 'Pedido não encontrado'
                    },
                    409: {
                        description: 'Pedido não está aguardando pagamento'
                    },
                },
            },
        },
        '/pedidos/{id}/status': {
            patch: {
                tags: ['Pedidos & Multicanalidade'],
                summary: 'Atualizar status de um pedido',
                security: [{ bearerAuth: [] }],
                parameters: [
                    {
                        name: 'id',
                        in: 'path',
                        required: true,
                        schema: {
                            type: 'integer',
                            example: '1'
                        },
                    },
                ],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    status: {
                                        type: 'string',
                                        enum: ['AGUARDANDO_PAGAMENTO', 'PAGO', 'EM_PREPARO', 'PRONTO', 'SAIU_ENTREGA', 'ENTREGUE', 'CANCELADO'],
                                        example: 'EM_PREPARO',
                                    },
                                },
                            },
                        },
                    },
                },
                responses: {
                    200: {
                        description: 'Status do pedido atualizado e registrado no log de auditoria'
                    },
                    401: {
                        description: 'Não autenticado'
                    },
                    403: {
                        description: 'Perfil não tem permissão (ex: CLIENTE bloqueado)'
                    },
                    404: {
                        description: 'Pedido não encontrado'
                    },
                },
            },
        },
    },
};