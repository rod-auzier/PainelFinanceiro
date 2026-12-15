/**
 * useMesSelecionado — mês escolhido no seletor de mês ("AAAA-MM").
 *
 * Retorna `[mes, setMes]`, como o `useState`, mas o valor é COMPARTILHADO por todo o painel
 * (context/MesSelecionadoContext.jsx): Resumo, Receitas, Despesas e a barra lateral veem o mesmo mês.
 * Ao trocar de página o mês continua; ao recarregar, volta ao mês atual.
 * O mês nunca fica antes de MES_INICIAL (outubro/2026) nem depois do mês atual.
 */
export { useMesSelecionadoContexto as useMesSelecionado } from '../context/MesSelecionadoContext.jsx';
