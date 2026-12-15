/**
 * Cálculos PUROS da tela de Resumo — só reaproveitam os dados que a API já devolve
 * (totais do mês e lista de despesas); nada aqui altera regras de cálculo do backend.
 * Funções sem efeito colateral, fáceis de testar.
 */

/**
 * Agrupa as despesas por categoria, da MAIOR para a MENOR.
 * Usa as categorias do USUÁRIO: `resolver(nome)` (de useCategorias) devolve a categoria de exibição
 * — casa pelo nome sem diferenciar maiúsculas e, sem correspondência, cai em "Outros" (só na
 * exibição; o dado gravado não muda). Categorias sem gasto não aparecem.
 *
 * @param   {Array<{ categoria: string, valor: number }>} despesas
 * @param   {(nome: string) => { nome: string, cor: string }} resolver
 * @returns {Array<{ categoria: string, cor: string, total: number, percentual: number }>}
 *          `percentual` = fatia (0–100) do TOTAL de despesas.
 */
export function agruparPorCategoria(despesas, resolver) {
  const grupos = new Map(); // nome de exibição → { categoria, cor, total }
  for (const d of despesas) {
    const { nome, cor } = resolver(d.categoria);
    const g = grupos.get(nome) ?? { categoria: nome, cor, total: 0 };
    g.total += Number(d.valor || 0);
    grupos.set(nome, g);
  }
  const totalGeral = [...grupos.values()].reduce((a, g) => a + g.total, 0);

  return [...grupos.values()]
    .filter((g) => g.total > 0)
    .map((g) => ({ ...g, percentual: totalGeral > 0 ? (g.total / totalGeral) * 100 : 0 }))
    .sort((a, b) => b.total - a.total);
}

/**
 * As `n` maiores despesas (padrão 5), da maior para a menor. Não altera o array recebido.
 * @param {Array<{ valor: number }>} despesas
 * @param {number} [n]
 */
export function maioresDespesas(despesas, n = 5) {
  return [...despesas].sort((a, b) => Number(b.valor) - Number(a.valor)).slice(0, n);
}

/**
 * Variação de um valor em relação ao mês anterior.
 * @param   {number} atual
 * @param   {number|null|undefined} anterior  `null`/`undefined` = não há mês anterior para comparar
 * @returns {null | { delta: number, percentual: number|null }}
 *          `null` sem mês anterior. `percentual` é `null` quando o anterior foi 0 (não dá para
 *          calcular %). `delta` = atual − anterior.
 */
export function variacao(atual, anterior) {
  if (anterior == null) return null;
  const delta = atual - anterior;
  return { delta, percentual: anterior !== 0 ? (delta / Math.abs(anterior)) * 100 : null };
}

/**
 * Quanto da receita foi comprometido pelas despesas (para a barra do card principal).
 *
 * @param   {number} receitas
 * @param   {number} despesas
 * @returns {{
 *   situacao: 'vazio' | 'sem-receita' | 'normal',
 *   percentual: number,   // despesas ÷ receitas × 100 (pode passar de 100); 0 se não aplicável
 *   parteDespesas: number, // 0–100: fatia vermelha da barra (despesas, limitada a 100)
 *   parteSobra: number,    // 0–100: fatia verde da barra (o que sobrou)
 *   sobra: number,         // receitas − despesas (negativo = faltou)
 * }}
 *   - 'vazio'       → sem receitas e sem despesas (nada a mostrar);
 *   - 'sem-receita' → há despesas mas nenhuma receita (barra toda vermelha);
 *   - 'normal'      → há receita.
 */
export function comprometimento(receitas, despesas) {
  const sobra = receitas - despesas;
  if (receitas <= 0 && despesas <= 0) {
    return { situacao: 'vazio', percentual: 0, parteDespesas: 0, parteSobra: 0, sobra };
  }
  if (receitas <= 0) {
    return { situacao: 'sem-receita', percentual: 0, parteDespesas: 100, parteSobra: 0, sobra };
  }
  const percentual = (despesas / receitas) * 100;
  const parteDespesas = Math.min(percentual, 100);
  return { situacao: 'normal', percentual, parteDespesas, parteSobra: 100 - parteDespesas, sobra };
}

/**
 * FRASE DE DESTAQUE do card "Saldo final" (abaixo do valor grande).
 *   - sobrou > 0  → { tipo: 'guardou', pct }  "Você guardou X% da receita" (X em verde);
 *   - faltou      → { tipo: 'acima', pct }    "Você gastou X% acima da receita" (X em vermelho);
 *   - sobra = 0   → { tipo: 'guardou', pct: 0 } (neutro);
 *   - sem receita → { tipo: 'sem-receita' }   "Sem receitas lançadas neste mês".
 * `pct` = |sobra| ÷ receitas × 100, arredondado. Só apresentação: usa os totais que a API devolve.
 * @param {number} receitas
 * @param {number} despesas
 */
export function fraseDoSaldo(receitas, despesas) {
  if (!(receitas > 0)) return { tipo: 'sem-receita', pct: 0 };
  const sobra = receitas - despesas;
  const pct = Math.round((Math.abs(sobra) / receitas) * 100);
  return { tipo: sobra < 0 ? 'acima' : 'guardou', pct };
}

/**
 * A meta em DESTAQUE no Resumo: a "próxima a concluir" — a primeira, na MESMA ordem da aba Metas
 * (lib/metas.js → ordenarMetas: pendentes, do menor para o maior valorAlvo), que tem valor alvo e
 * ainda não foi atingida (progresso < 1, calculado no servidor em `acompanhamento`).
 * @param   {Array} metas  metas de GET /api/metas (já com `acompanhamento`)
 * @param   {(metas: Array) => { pendentes: Array }} ordenar  ordenarMetas (injetada: evita import circular)
 * @returns {{ estado: 'nenhuma' } | { estado: 'todas' } | { estado: 'meta', meta: object }}
 *          'nenhuma' = o usuário não tem metas; 'todas' = nenhuma pendente com valor a atingir.
 */
export function metaEmDestaque(metas, ordenar) {
  if (!metas?.length) return { estado: 'nenhuma' };
  const meta = ordenar(metas).pendentes.find(
    (m) => typeof m.valorAlvo === 'number' && m.valorAlvo > 0 && (m.acompanhamento?.progresso ?? 0) < 1,
  );
  return meta ? { estado: 'meta', meta } : { estado: 'todas' };
}

/**
 * Soma das linhas CALCULADAS ("Outras compras no cartão (nome)", `virtual: true`) por categoria de
 * exibição — para a etiqueta "R$ x não detalhado" na lista de categorias (cai em "Outros").
 * @param   {Array<{ categoria: string, valor: number, virtual?: boolean }>} despesas
 * @param   {(nome: string) => { nome: string }} resolver
 * @returns {Map<string, number>} nome da categoria de exibição → soma (só categorias com linhas calculadas)
 */
export function naoDetalhadoPorCategoria(despesas, resolver) {
  const somas = new Map();
  for (const d of despesas) {
    if (!d.virtual) continue;
    const { nome } = resolver(d.categoria);
    somas.set(nome, (somas.get(nome) ?? 0) + Number(d.valor || 0));
  }
  return somas;
}
