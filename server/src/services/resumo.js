/**
 * Totais do RESUMO — receitas e despesas de um período, num lugar SÓ.
 *
 * Usado pelo card do mês (GET /api/resumo) e pelo mini gráfico de evolução
 * (GET /api/resumo/evolucao): os dois mostram exatamente os mesmos números porque chamam esta
 * função. Nada de fórmula repetida:
 *   - receitas = soma de Receita.valor do período (services/totais.js → somarValor);
 *   - despesas = total CORRIGIDO pelos cartões: despesas fora do cartão + Σ max(fatura, detalhado)
 *     de cada cartão (services/cartao.js → totalDespesasCorrigido).
 * Só LÊ o banco (não gera fixos nem altera nada). Tudo filtrado por `userId`.
 */
import { Receita } from '../models/Receita.js';
import { somarValor } from './totais.js';
import { totalDespesasCorrigido } from './cartao.js';
import { MES_INICIAL, mesAtual } from '../utils/mes.js';

/**
 * Receitas e despesas (corrigidas) de um mês — ou de MES_INICIAL em diante, sem `mes`.
 * @param   {string} userId
 * @param   {string} [mes] "AAAA-MM"
 * @returns {Promise<{ totalReceitas: number, despesas: { lancadas: number, total: number, pago: number, naoDetalhado: number } }>}
 */
export async function totaisDoPeriodo(userId, mes) {
  const [totalReceitas, despesas] = await Promise.all([
    somarValor(Receita, userId, mes),
    totalDespesasCorrigido(userId, mes ? { mes } : {}),
  ]);
  return { totalReceitas, despesas };
}

/** Quantidades de meses aceitas pelo gráfico de evolução (o chip alterna 3 / 6 / 12). */
export const PERIODOS_EVOLUCAO = [3, 6, 12];

/**
 * Lista de meses do gráfico de evolução: os últimos `n` meses terminando em `ate`, do mais antigo
 * ao mais recente, nunca antes de MES_INICIAL e nunca depois do mês atual. Função PURA.
 * @param {number} n
 * @param {string} ate   "AAAA-MM" (já limitado ao mês atual por quem chama)
 * @returns {string[]}
 */
export function mesesDaEvolucao(n, ate) {
  const meses = [];
  for (let mes = ate; mes >= MES_INICIAL && meses.length < n; ) {
    meses.unshift(mes);
    const [ano, m] = mes.split('-').map(Number);
    mes = m === 1 ? `${ano - 1}-12` : `${ano}-${String(m - 1).padStart(2, '0')}`;
  }
  return meses;
}

/**
 * Série do gráfico de evolução: um ponto por mês, com os MESMOS totais do card do mês.
 * @param {string} userId
 * @param {number} n     3, 6 ou 12
 * @param {string} ate   último mês da série ("AAAA-MM", entre MES_INICIAL e o mês atual)
 * @param {string} [hoje] mês atual (padrão: agora, America/Fortaleza). Parâmetro para testes.
 * @returns {Promise<Array<{ mes: string, receitas: number, despesas: number, sobrou: number, status: 'fechado'|'andamento' }>>}
 */
export async function evolucaoMensal(userId, n, ate, hoje = mesAtual()) {
  const meses = mesesDaEvolucao(n, ate);
  return Promise.all(
    meses.map(async (mes) => {
      const { totalReceitas, despesas } = await totaisDoPeriodo(userId, mes);
      return {
        mes,
        receitas: totalReceitas,
        despesas: despesas.total,
        sobrou: Math.round((totalReceitas - despesas.total) * 100) / 100, // centavos (evita 0,0000001)
        status: mes < hoje ? 'fechado' : 'andamento', // anterior ao mês atual = fechado
      };
    }),
  );
}
