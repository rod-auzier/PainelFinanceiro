/**
 * MesSelecionadoContext — o MÊS SELECIONADO ("AAAA-MM"), um só para o painel inteiro.
 *
 * Resumo, Receitas e Despesas leem e escrevem aqui (pelo hook `useMesSelecionado`, que o seletor de mês
 * usa via `onTrocarMes`), e a barra lateral lê para a pílula "N a pagar". Assim:
 *  - ao ir de Resumo para Receitas ou Despesas, o mês escolhido continua o mesmo;
 *  - em Porquinho e Metas (sem mês), a pílula usa o último mês escolhido (ou o atual);
 *  - ao recarregar a página, volta ao mês atual (fica só em memória — nada de storage).
 *
 * Limites: nunca antes de MES_INICIAL (2026-10) nem depois do mês atual (fuso America/Fortaleza) —
 * `setMes` ajusta qualquer valor fora disso.
 */
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { limitarAoInicio, mesAtualDoPainel } from '../lib/mes.js';

const MesSelecionadoContext = createContext(null);
const FORMATO = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Ajusta um "AAAA-MM" ao intervalo do painel: [MES_INICIAL, mês atual]. */
function ajustar(mes) {
  const atual = mesAtualDoPainel();
  if (!FORMATO.test(String(mes))) return atual;
  const limitado = limitarAoInicio(mes);
  return limitado > atual ? atual : limitado;
}

export function MesSelecionadoProvider({ children }) {
  const [mes, setMesEstado] = useState(mesAtualDoPainel);
  const setMes = useCallback((novo) => setMesEstado(ajustar(novo)), []);
  const valor = useMemo(() => [mes, setMes], [mes, setMes]);
  return <MesSelecionadoContext.Provider value={valor}>{children}</MesSelecionadoContext.Provider>;
}

/** `[mes, setMes]` do mês selecionado compartilhado (ver o topo do arquivo). */
export function useMesSelecionadoContexto() {
  const ctx = useContext(MesSelecionadoContext);
  if (!ctx) throw new Error('useMesSelecionado precisa estar dentro de <MesSelecionadoProvider>');
  return ctx;
}
