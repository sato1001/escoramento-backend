export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Escoramento.com API',
    version: '1.0.0',
    description:
      'API REST para recebimento de solicitações de locação de equipamentos, consulta pública segura e gerenciamento administrativo.',
  },
  servers: [
    {
      url: 'http://localhost:3001',
      description: 'Servidor local de desenvolvimento',
    },
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      RequestStatus: {
        type: 'string',
        enum: ['PENDING', 'UNDER_REVIEW', 'APPROVED', 'CANCELLED'],
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              code: { type: 'string' },
              message: { type: 'string' },
              details: { type: 'array', items: { type: 'object' } },
            },
          },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Healthcheck da API e conexão MongoDB',
        responses: {
          200: { description: 'API e banco operacionais' },
          503: { description: 'Banco desconectado' },
        },
      },
    },
    '/api/requests': {
      post: {
        tags: ['Público'],
        summary: 'Criar solicitação com até 5 documentos (PDF, PNG, JPEG)',
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['customerName', 'customerEmail', 'customerPhone', 'description'],
                properties: {
                  customerName: { type: 'string', example: 'João Silva' },
                  customerEmail: { type: 'string', format: 'email', example: 'joao@empresa.com' },
                  customerPhone: { type: 'string', example: '11999998888' },
                  description: {
                    type: 'string',
                    example: 'Necessito de escoramento metálico para laje de 200m2.',
                  },
                  documents: {
                    type: 'array',
                    items: { type: 'string', format: 'binary' },
                    maxItems: 5,
                  },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Solicitação criada com protocolCode e lookupToken' },
          400: { description: 'Dados ou arquivos inválidos' },
        },
      },
    },
    '/api/requests/{identifier}/status': {
      post: {
        tags: ['Público'],
        summary: 'Consultar status da solicitação com token',
        parameters: [
          {
            name: 'identifier',
            in: 'path',
            required: true,
            schema: { type: 'string' },
            description: 'Protocolo (ex: ESC-2026-...) ou ID',
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['token'],
                properties: {
                  token: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Status atual da solicitação' },
          401: { description: 'Token inválido' },
          404: { description: 'Solicitação não encontrada' },
        },
      },
    },
    '/api/admin/auth/login': {
      post: {
        tags: ['Admin - Auth'],
        summary: 'Autenticar operador administrativo',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', example: 'admin@escoramento.com' },
                  password: { type: 'string', example: 'Admin@123' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'JWT emitido com sucesso' },
          401: { description: 'Credenciais inválidas' },
        },
      },
    },
    '/api/admin/requests': {
      get: {
        tags: ['Admin - Solicitações'],
        summary: 'Listar solicitações com paginação no servidor e filtro por status',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
          {
            name: 'status',
            in: 'query',
            schema: { $ref: '#/components/schemas/RequestStatus' },
          },
        ],
        responses: {
          200: { description: 'Lista paginada de solicitações' },
          401: { description: 'Não autorizado' },
        },
      },
    },
    '/api/admin/requests/{id}': {
      get: {
        tags: ['Admin - Solicitações'],
        summary: 'Consultar detalhes completos e documentos da solicitação',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: { description: 'Detalhes da solicitação e documentos' },
          401: { description: 'Não autorizado' },
          404: { description: 'Não encontrada' },
        },
      },
      patch: {
        tags: ['Admin - Solicitações'],
        summary: 'Editar dados cadastrais e descrição da solicitação',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  customerName: { type: 'string' },
                  customerEmail: { type: 'string' },
                  customerPhone: { type: 'string' },
                  description: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Solicitação atualizada' },
          400: { description: 'Dados inválidos' },
          401: { description: 'Não autorizado' },
          404: { description: 'Não encontrada' },
        },
      },
    },
    '/api/admin/requests/{id}/status': {
      patch: {
        tags: ['Admin - Solicitações'],
        summary: 'Alterar status respeitando as transições permitidas',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: {
                  status: { $ref: '#/components/schemas/RequestStatus' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Status atualizado' },
          401: { description: 'Não autorizado' },
          404: { description: 'Não encontrada' },
          422: { description: 'Transição de status não permitida' },
        },
      },
    },
    '/api/admin/requests/{id}/documents': {
      post: {
        tags: ['Admin - Documentos'],
        summary: 'Adicionar documentos à solicitação (máx. 5 no total)',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  documents: {
                    type: 'array',
                    items: { type: 'string', format: 'binary' },
                  },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Documentos adicionados' },
          400: { description: 'Arquivo inválido ou limite excedido' },
          401: { description: 'Não autorizado' },
        },
      },
    },
    '/api/admin/requests/{id}/documents/{documentId}/url': {
      get: {
        tags: ['Admin - Documentos'],
        summary: 'Obter URL temporária assinada para visualizar/baixar documento',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'documentId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: { description: 'URL temporária gerada' },
          401: { description: 'Não autorizado' },
          404: { description: 'Documento não encontrado' },
        },
      },
    },
    '/api/admin/requests/{id}/documents/{documentId}': {
      delete: {
        tags: ['Admin - Documentos'],
        summary: 'Remover documento do storage e do banco',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'documentId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: { description: 'Documento removido' },
          401: { description: 'Não autorizado' },
          404: { description: 'Documento não encontrado' },
        },
      },
    },
  },
};
