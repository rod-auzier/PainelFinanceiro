/**
 * Rotas de Despesas — montadas em /api/despesas (ver routes/index.js).
 * TODAS exigem autenticação (`router.use(authRequired)`).
 *
 *   GET    /api/despesas       -> listarDespesas  (abrir um mês gera os fixos automaticamente)
 *   GET    /api/despesas/pendentes -> contarPendentes ("N a pagar" do menu: ?mes=AAAA-MM ou o atual; só leitura)
 *   POST   /api/despesas       -> criarDespesa
 *   PUT    /api/despesas/:id   -> atualizarDespesa  (não altera o status `paga`)
 *   PATCH  /api/despesas/pagas -> marcarTodasPagas  (pagar/despagar em lote: mês todo ou um cartão; Desfazer)
 *   PATCH  /api/despesas/:id   -> atualizarPagamento (marca/desmarca UMA despesa como paga)
 *   DELETE /api/despesas/:id   -> removerDespesa
 */
import { Router } from 'express';
import { authRequired } from '../middlewares/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  listarDespesas,
  contarPendentes,
  criarDespesa,
  atualizarDespesa,
  atualizarPagamento,
  marcarTodasPagas,
  removerDespesa,
} from '../controllers/despesa.controller.js';

const router = Router();

router.use(authRequired);

router.get('/', asyncHandler(listarDespesas));
router.get('/pendentes', asyncHandler(contarPendentes));
router.post('/', asyncHandler(criarDespesa));
router.put('/:id', asyncHandler(atualizarDespesa));
// '/pagas' vem ANTES de '/:id', senão o Express trataria "pagas" como um id.
router.patch('/pagas', asyncHandler(marcarTodasPagas));
router.patch('/:id', asyncHandler(atualizarPagamento));
router.delete('/:id', asyncHandler(removerDespesa));

export default router;
