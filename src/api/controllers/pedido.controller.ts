import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../../infrastructure/database/prisma';

// 1. Schema de criação de pedido com Multicanalidade obrigatória
const criarPedidoSchema = z.object({
    unidadeId: z.number().int().positive('O ID da unidade deve ser um inteiro positivo.'),
    canalPedido: z.enum(['APP', 'TOTEM', 'BALCAO', 'PICKUP', 'WEB'], {
        message: 'O canal do pedido é obrigatório e deve ser um dos seguintes: APP, TOTEM, BALCAO, PICKUP, WEB.',
    }),
    observacoes: z.string().optional(),
    itens: z
        .array(
            z.object({
                produtoId: z.number().int().positive('O ID do produto deve ser positivo.'),
                quantidade: z.number().int().positive('A quantidade deve ser de no mínimo 1 unidade'),
            })
        )
        .min(1, 'O pedido deve conter no mínimo 1 item.'),
});

// 2. Schema de simulação de pagamento Mock
const pagamentoMockSchema = z.object({
    metodo: z.enum(['MOCK_CARTAO', 'MOCK_PIX']),
    autorizar: z.boolean({
        message: 'O campo autorizar (true/false) é obrigatório para o Gateway Mock.',
    }),
});

// 3. Schema de atualização de status do pedido
const atualizarStatusSchema = z.object({
    status: z.enum(['AGUARDANDO_PAGAMENTO', 'PAGO', 'EM_PREPARO', 'PRONTO', 'SAIU_ENTREGA', 'ENTREGUE', 'CANCELADO']),
});


export class PedidoController {
    // POST /pedidos (Criação de pedido com checagem e baixa atômica de estoque)
    async criar(req: Request, res: Response, next: NextFunction) {
        try {
            const dados = criarPedidoSchema.parse(req.body);
            const usuarioId = req.usuario!.id; // Usuário autenticado via Token JWT

            // 1. Validar se a unidade física existe e está ativa
            const unidade = await prisma.unidade.findUnique({
                where: { id: dados.unidadeId }
            });

            if (!unidade) {
                return res.status(404).json({
                    timestamp: new Date().toISOString(),
                    status: 404,
                    error: 'Not Found',
                    mensagem: `Unidade com ID ${dados.unidadeId} não encontrada.`,
                });
            }

            // 2. Transação Atômica: Validação de Estoque Concorrente + Baixa + Criação do Pedido
            const resultado = await prisma.$transaction(async (tx) => {
                let valorTotal = 0;
                const itensFormatados: Array<{
                    produtoId: number;
                    quantidade: number;
                    precoUnitario: number;
                    subtotal: number;
                }> = [];

                for (const item of dados.itens) {
                    // Busca o produto no catálogo
                    const produto = await tx.produto.findUnique({
                        where: { id: item.produtoId },
                    });

                    if (!produto || !produto.ativo) {
                        throw new Error(`PRODUTO_INEXISTENTE_${item.produtoId}`);
                    }

                    // Checa o estoque concorrente nesta filial específica
                    const estoque = await tx.estoqueUnidade.findUnique({
                        where: {
                            produtoId_unidadeId: {
                                produtoId: item.produtoId,
                                unidadeId: dados.unidadeId,
                            },
                        },
                    });

                    if (!estoque || estoque.quantidade < item.quantidade) {
                        throw new Error(`ESTOQUE_INSUFICIENTE_${produto.nome}_SALDO_${estoque ? estoque.quantidade : 0}`);
                    }

                    // Baixa imediata de estoque
                    const novoSaldo = estoque.quantidade - item.quantidade;
                    await tx.estoqueUnidade.update({
                        where: { id: estoque.id },
                        data: {
                            quantidade: novoSaldo,
                            indisponivel: novoSaldo <= 0,
                        },
                    });

                    const subtotal = produto.preco * item.quantidade;
                    valorTotal += subtotal;

                    itensFormatados.push({
                        produtoId: item.produtoId,
                        precoUnitario: produto.preco,
                        quantidade: item.quantidade,
                        subtotal,
                    });
                }

                // Cria o registro do Pedido com status inicial AGUARDANDO_PAGAMENTO
                const pedidoCriado = await tx.pedido.create({
                    data: {
                        usuarioId,
                        unidadeId: dados.unidadeId,
                        total: valorTotal,
                        canalPedido: dados.canalPedido,
                        status: 'AGUARDANDO_PAGAMENTO',
                        observacoes: dados.observacoes,
                        itens: {
                            create: itensFormatados,
                        },
                    },
                    include: {
                        itens: {
                            include: {
                                produto: {
                                    select: { nome: true, preco: true },
                                },
                            },
                        },
                    },
                });

                // Registro de Auditoria
                await tx.logAuditoria.create({
                    data: {
                        usuarioId,
                        acao: 'CRIACAO_PEDIDO',
                        entidade: 'Pedido',
                        entidadeId: pedidoCriado.id,
                        detalhes: `Pedido #${pedidoCriado.id} criado via canal ${dados.canalPedido} no valor de R$ ${valorTotal.toFixed(2)}.`,
                    },
                });

                return pedidoCriado;
            });
            return res.status(201).json({
                status: 'success',
                codigo: 'PEDIDO_CRIADO',
                mensagem: `Pedido #${resultado.id} criado e estoque atualizado com sucesso. Aguardando pagamento.`,
                dados: resultado,
            });
        } catch (error: any) {
            // Captura erros de regra de negócio disparados dentro da transação
            if (typeof error.message === 'string') {
                if (error.message.startsWith('PRODUTO_INEXISTENTE_')) {
                    const produtoId = error.message.replace('PRODUTO_INEXISTENTE_', '');
                    return res.status(404).json({
                        timestamp: new Date().toISOString(),
                        status: 404,
                        error: 'Not Found',
                        mensagem: `Produto com ID ${produtoId} não encontrado ou inativo.`,
                    });
                }

                if (error.message.startsWith('ESTOQUE_INSUFICIENTE_')) {
                    const partes = error.message.split('_');
                    const nomeproduto = partes[2];
                    const saldo = partes[4];
                    return res.status(409).json({
                        timestamp: new Date().toISOString(),
                        status: 409,
                        error: 'Conflict',
                        mensagem: `Saldo insuficiente para o produto ${nomeproduto}. Saldo atual: ${saldo}`,
                    });
                }
            }

            return next(error);
        }
    }

    // POST /pedidos/:id/pagamento-mock (Simulação de Pagamento)
    async processarPagamentoMock(req: Request, res: Response, next: NextFunction) {
        try {
            const pedidoId = Number(req.params.id);
            if (isNaN(pedidoId)) {
                return res.status(400).json({
                    timestamp: new Date().toISOString(),
                    status: 400,
                    error: 'Bad Request',
                    mensagem: 'ID do pedido inválido.',
                });
            }
            const { metodo, autorizar } = pagamentoMockSchema.parse(req.body);

            const pedido = await prisma.pedido.findUnique({
                where: { id: pedidoId },
            });

            if (!pedido) {
                return res.status(404).json({
                    timestamp: new Date().toISOString(),
                    status: 404,
                    error: 'Not Found',
                    mensagem: `Pedido com ID ${pedidoId} não encontrado.`,
                });
            }

            if (pedido.status !== 'AGUARDANDO_PAGAMENTO') {
                return res.status(409).json({
                    timestamp: new Date().toISOString(),
                    status: 409,
                    error: 'Conflict',
                    mensagem: `Este pedido já se encontra no status '${pedido.status}' e não pode receber novo pagamento.`,
                });
            }

            const transacaoMockId = `MOCK_TX_${Date.now()}`;

            if (autorizar) {
                // Pagamento APROVADO
                const pagamento = await prisma.pagamento.create({
                    data: {
                        pedidoId,
                        metodo,
                        status: 'APROVADO',
                        transacaoId: transacaoMockId,
                        valor: pedido.total,
                    },
                });

                const pedidoAtualizado = await prisma.pedido.update({
                    where: { id: pedidoId },
                    data: { status: 'PAGO' },
                });

                // Auditoria
                await prisma.logAuditoria.create({
                    data: {
                        usuarioId: req.usuario?.id,
                        acao: 'PAGAMENTO_APROVADO',
                        entidade: 'Pedido',
                        entidadeId: pedido.id,
                        detalhes: `Pagamento de R$ ${pedido.total.toFixed(2)} aprovado via Gateway Mock (${metodo}). Transação: ${transacaoMockId}.`,
                    },
                });

                return res.status(200).json({
                    status: 'success',
                    codigo: 'PEDIDO_PAGO',
                    mensagem: `Pagamento do pedido #${pedidoId} aprovado com sucesso.`,
                    pagamento,
                    pedido: pedidoAtualizado,
                });
            } else {
                // Pagamento RECUSADO
                const pagamento = await prisma.pagamento.create({
                    data: {
                        pedidoId,
                        metodo,
                        status: 'RECUSADO',
                        transacaoId: transacaoMockId,
                        valor: pedido.total,
                    },
                });

                // Auditoria
                await prisma.logAuditoria.create({
                    data: {
                        usuarioId: req.usuario?.id,
                        acao: 'PAGAMENTO_RECUSADO',
                        entidade: 'Pedido',
                        entidadeId: pedido.id,
                        detalhes: `Pagamento de R$ ${pedido.total.toFixed(2)} recusado via Gateway Mock (${metodo}). Transação: ${transacaoMockId}.`,
                    },
                });

                return res.status(400).json({
                    timestamp: new Date().toISOString(),
                    status: 400,
                    error: 'Bad request',
                    mensagem: `Pagamento do pedido #${pedidoId} recusado pelo Gateway Mock.`,
                    pagamento,
                });
            }
        } catch (error) {
            return next(error);
        }
    }

    // GET /pedidos (Listar pedidos com suporte ao filtro obrigatório de canalPedido)
    async listar(req: Request, res: Response, next: NextFunction) {
        try {
            const { canalPedido, status, unidadeId } = req.query;

            const whereClause: any = {};

            if (canalPedido && typeof canalPedido === 'string') {
                whereClause.canalPedido = canalPedido.toUpperCase();
            }

            if (status && typeof status === 'string') {
                whereClause.status = status.toUpperCase();
            }

            if (unidadeId) {
                whereClause.unidadeId = Number(unidadeId);
            }

            const pedidos = await prisma.pedido.findMany({
                where: whereClause,
                include: {
                    itens: {
                        include: {
                            produto: { select: { nome: true } },
                        },
                    },
                    pagamento: true,
                    unidade: { select: { nomeFantasia: true } },

                },
                orderBy: { criadoEm: 'desc' },
            });

            return res.status(200).json({
                total: pedidos.length,
                pedidos,
            });
        } catch (error) {
            return next(error)
        }
    }

    // GET /pedidos/:id (Consultar detalhes de um pedido específico)
    async consultarPorId(req: Request, res: Response, next: NextFunction) {
        try {
            const id = Number(req.params.id);
            if (isNaN(id)) {
                return res.status(400).json({
                    timestamp: new Date().toISOString(),
                    status: 400,
                    error: 'Bad Request',
                    mensagem: 'ID do pedido inválido.',
                });
            }

            const pedido = await prisma.pedido.findUnique({
                where: { id },
                include: {
                    itens: {
                        include: {
                            produto: { select: { nome: true, preco: true, categoria: true } },
                        },
                    },
                    pagamento: true,
                    unidade: true,
                },
            });


            if (!pedido) {
                return res.status(404).json({
                    timestamp: new Date().toISOString(),
                    status: 404,
                    error: "Not Found",
                    mensagem: `Pedido #${id} não encontrado`,
                });
            }

            return res.status(200).json({ pedido });
        } catch (error) {
            return next(error);
        }
    }

    // PATCH /pedidos/:id/status (Ciclo de Vida do Pedido - Cozinha/KDS e Balcão)
    async atualizarStatus(req: Request, res: Response, next: NextFunction) {
        try {
            const { status } = atualizarStatusSchema.parse(req.body);
            const id = Number(req.params.id);
            if (isNaN(id)) {
                return res.status(400).json({
                    timestamp: new Date().toISOString(),
                    status: 400,
                    error: 'Bad Request',
                    mensagem: 'ID do pedido inválido.',
                });
            }

            const pedido = await prisma.pedido.findUnique({
                where: { id },
            });

            if (!pedido) {
                return res.status(404).json({
                    timestamp: new Date().toISOString(),
                    status: 404,
                    error: "Not Found",
                    mensagem: `Pedido #${id} não encontrado`,
                });
            }

            const pedidoAtualizado = await prisma.pedido.update({
                where: { id },
                data: { status },
            });

            // Auditoria
            await prisma.logAuditoria.create({
                data: {
                    usuarioId: req.usuario?.id,
                    acao: 'ATUALIZACAO_STATUS',
                    entidade: 'Pedido',
                    entidadeId: id,
                    detalhes: `Status do pedido alterado de '${pedido.status}' para '${status}'.`,
                },
            });

            return res.status(200).json({
                mensagem: 'Status do pedido atualizado com sucesso!',
                pedido: pedidoAtualizado,
            });
        } catch (error) {
            return next(error);
        }
    }
}
