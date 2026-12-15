/**
 * Controller de Resumo financeiro.
 * Agrega os valores das receitas e despesas do usuário autenticado. As somas vêm de
 * services/resumo.js (`totaisDoPeriodo`) — a MESMA função do card do mês e do gráfico de evolução.
 */
import { gerarFixosDoMesTodos } from '../services/fixos.js';
import { cartoesDoMes } from '../services/cartao.js';
import { PERIODOS_EVOLUCAO, evolucaoMensal, totaisDoPeriodo } from '../services/resumo.js';
import { MES_INICIAL, lerMesOpcional, mesAtual } from '../utils/mes.js';

/**
 * Retorna os totais financeiros do usuário autenticado.
 *
 * @route   GET /api/resumo?mes=AAAA-MM
 * @access  Privado — header `Authorization: Bearer <token>`
 * @param   {import('express').Request}  req  — usa `req.userId`
 * @param   {string} [req.query.mes]          — "AAAA-MM" (não anterior a MES_INICIAL): totais só
 *                                              daquele mês. Sem `mes`, totais de MES_INICIAL em diante.
 *                                              Com `mes`, abrir o mês também gera os fixos dele (como
 *                                              nas listas), para os totais já incluírem os recorrentes.
 * @param   {import('express').Response} res
 * @returns {200} JSON:
 *   ```
 *   {
 *     "totalReceitas": number,  // soma de todos os Receita.valor (do mês, se informado)
 *     "totalDespesas": number,  // despesas lançadas + "outras compras no cartão" (parte da fatura
 *                               // não detalhada) — total CORRIGIDO, ver services/cartao.js
 *     "outrasComprasCartao": number, // soma das partes não detalhadas das faturas (todos os cartões) incluída em totalDespesas
 *     "cartaoExcedeu": boolean, // (só com `mes`) em algum cartão, as despesas passam do total da fatura informado
 *     "saldo":         number,  // totalReceitas - totalDespesas (pode ser negativo)
 *     "totalPago":     number,  // parte do totalDespesas já marcada como PAGA (informativo; a linha
 *                               // virtual do cartão conta como paga quando a fatura está paga)
 *     "faltaPagar":    number,  // totalDespesas - totalPago (nunca negativo; informativo)
 *     "fixosGerados":  number   // fixos criados automaticamente nesta chamada (0 na maioria)
 *   }
 *   ```
 * @returns {400} `{ message }` — `mes` fora do formato AAAA-MM ou anterior a MES_INICIAL.
 * @returns {401} se o token estiver ausente/inválido (barrado pelo middleware antes de chegar aqui).
 */
export async function obterResumo(req, res) {
  const { mes, erro } = lerMesOpcional(req.query.mes);
  if (erro) return res.status(400).json({ message: erro });

  // Abrir um mês gera os fixos dele (idempotente; só até o mês atual) ANTES de somar.
  const gerados = mes ? await gerarFixosDoMesTodos(req.userId, mes) : { total: 0 };

  // Receitas + despesas CORRIGIDAS pelo cartão (services/resumo.js — a mesma conta do gráfico de
  // evolução e, por baixo, a mesma função central do Total guardado).
  const [{ totalReceitas, despesas }, cartao] = await Promise.all([
    totaisDoPeriodo(req.userId, mes),
    mes ? cartoesDoMes(req.userId, mes) : null,
  ]);
  const totalDespesas = despesas.total;
  const totalPago = despesas.pago;

  // O saldo e o total usam TODAS as despesas, pagas ou não. `totalPago`/`faltaPagar` só
  // informam o andamento dos pagamentos.
  res.json({
    totalReceitas,
    totalDespesas,
    outrasComprasCartao: despesas.naoDetalhado,
    cartaoExcedeu: Boolean(cartao?.excedeu),
    saldo: totalReceitas - totalDespesas,
    totalPago,
    faltaPagar: Math.max(0, Math.round((totalDespesas - totalPago) * 100) / 100), // arredonda p/ centavos (evita 0,0000001)
    fixosGerados: gerados.total,
  });
}

/**
 * Série do mini gráfico "Evolução" do Resumo: receitas, despesas e quanto sobrou, mês a mês.
 *
 * @route   GET /api/resumo/evolucao?meses=N&ate=AAAA-MM
 * @access  Privado — header `Authorization: Bearer <token>`
 * @param   {string} [req.query.meses]  3, 6 ou 12 (padrão 6): quantos meses, no MÁXIMO.
 * @param   {string} [req.query.ate]    último mês da série (padrão: o mês atual). Limitado ao mês atual
 *                                      (meses futuros não entram) e nunca anterior a MES_INICIAL.
 * @returns {200} `{ meses: N, evolucao: [{ mes, receitas, despesas, sobrou, status }] }` do mais ANTIGO
 *          ao mais recente. `status` = "fechado" (antes do mês atual) ou "andamento". Nunca antes de
 *          MES_INICIAL (com poucos meses de painel, vêm menos pontos que N). Os totais são os MESMOS do
 *          GET /api/resumo?mes= (despesas = fora do cartão + Σ max(fatura, detalhado) por cartão).
 *          Só lê: não gera fixos (o Resumo pede esta série depois de abrir o mês).
 * @returns {400} `{ message }` — `meses` fora de 3/6/12 ou `ate` inválido.
 */
export async function obterEvolucao(req, res) {
  const meses = req.query.meses === undefined || req.query.meses === '' ? 6 : Number(req.query.meses);
  if (!PERIODOS_EVOLUCAO.includes(meses)) {
    return res.status(400).json({ message: `meses deve ser ${PERIODOS_EVOLUCAO.join(', ')}` });
  }
  const { mes, erro } = lerMesOpcional(req.query.ate);
  if (erro) return res.status(400).json({ message: erro.replace(/^mes/, 'ate') });

  const hoje = mesAtual();
  const ate = !mes || mes > hoje ? hoje : mes; // nunca além do mês atual
  // Antes de outubro/2026 (relógio errado) não há o que mostrar.
  const evolucao = ate < MES_INICIAL ? [] : await evolucaoMensal(req.userId, meses, ate, hoje);
  res.json({ meses, evolucao });
}
