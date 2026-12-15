/**
 * Rota de Resumo — montada em /api/resumo (ver routes/index.js).
 * Exige autenticação.
 *
 *   GET /api/resumo          -> obterResumo   ({ totalReceitas, totalDespesas, saldo, ... })
 *   GET /api/resumo/evolucao -> obterEvolucao (série mês a mês do mini gráfico — ?meses=3|6|12&ate=AAAA-MM)
 */
import { Router } from 'express';
import { authRequired } from '../middlewares/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { obterEvolucao, obterResumo } from '../controllers/resumo.controller.js';

const router = Router();

router.get('/', authRequired, asyncHandler(obterResumo));
router.get('/evolucao', authRequired, asyncHandler(obterEvolucao));

export default router;
