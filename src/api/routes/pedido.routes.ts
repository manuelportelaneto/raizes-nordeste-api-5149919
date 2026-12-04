import { Router } from 'express';
import { PedidoController } from '../controllers/pedido.controller';
import { autenticarToken, autorizarPerfis } from '../middlewares/auth.middleware';

const pedidoRoutes = Router();
const pedidoController = new PedidoController();

// 1. Criar novo pedido (exige login de cliente ou atendente)
pedidoRoutes.post('/pedidos', autenticarToken, (req, res, next) => pedidoController.criar(req, res, next)
);

// 2. Simular pagamento Mock (Aprovado ou Recusado)
pedidoRoutes.post('/pedidos/:id/pagamento-mock', autenticarToken, (req, res, next) =>
    pedidoController.processarPagamentoMock(req, res, next)
);

// 3. Listar pedidos (com filtro obrigatório ?canalPedido=TOTEM, etc.)
pedidoRoutes.get('/pedidos', autenticarToken, (req, res, next) =>
    pedidoController.listar(req, res, next)
);

// 4. Consultar detalhes de um pedido por ID.
pedidoRoutes.get('/pedidos/:id', autenticarToken, (req, res, next) =>
    pedidoController.consultarPorId(req, res, next)
);

// 5. Atualizar status do pedido (cozinha / atendentes / gerentes)
pedidoRoutes.patch(
    '/pedidos/:id/status',
    autenticarToken,
    autorizarPerfis(['ADMIN', 'GERENTE', 'ATENDENTE']),
    (req, res, next) => pedidoController.atualizarStatus(req, res, next)
);

export { pedidoRoutes };

