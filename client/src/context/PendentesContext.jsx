/**
 * PendentesContext — o número do aviso "N a pagar" do menu (pílula na sidebar, pontinho na barra de
 * baixo do celular): quantas despesas do MÊS ATUAL (fuso America/Fortaleza) ainda não estão pagas,
 * contando as linhas calculadas "Outras compras no cartão" cuja fatura não foi marcada como paga.
 *
 * De onde vem o número:
 *  1. GET /api/despesas/pendentes (leitura leve, só do usuário logado) ao entrar na área logada, ao
 *     trocar de página (com um pequeno atraso, para uma exclusão adiada já ter sido enviada) e ao voltar
 *     para a aba;
 *  2. NA HORA, pela própria tela de Despesas: quando ela está mostrando o mês atual, informa a contagem
 *     da lista que tem na tela (`informarDoMes`) a cada marcar/desmarcar "paga", "fatura paga", lote,
 *     exclusão ou Desfazer — sem esperar o servidor nem recarregar nada.
 * Falha ao buscar: mantém o último número (o menu nunca mostra erro por causa disso).
 *
 * API (usePendentes()): { quantidade: number, informarDoMes(mes, itens), atualizar() }
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../services/api.js';
import { mesAtual } from '../lib/mes.js';

const PendentesContext = createContext(null);

/** Atraso da releitura ao trocar de página (a exclusão adiada sai nesse mesmo momento). */
const ATRASO_RELEITURA = 800;

/** Mesma regra do servidor: pendente = não `paga` (linha calculada: fatura do cartão não paga). */
export const contarNaoPagas = (itens) => itens.filter((d) => !d.paga).length;

export function PendentesProvider({ children }) {
  const [quantidade, setQuantidade] = useState(0);

  const atualizar = useCallback(async () => {
    try {
      const { data } = await api.get('/despesas/pendentes');
      setQuantidade(Number(data.quantidade) || 0);
    } catch {
      /* mantém o último número */
    }
  }, []);

  /** A tela de Despesas informa a contagem da lista — só vale se ela estiver no mês atual. */
  const informarDoMes = useCallback((mes, itens) => {
    if (mes === mesAtual()) setQuantidade(contarNaoPagas(itens));
  }, []);

  // Releitura ao trocar de página (e na entrada).
  const { pathname } = useLocation();
  useEffect(() => {
    const id = setTimeout(atualizar, ATRASO_RELEITURA);
    return () => clearTimeout(id);
  }, [pathname, atualizar]);

  // Voltou para a aba (pode ter mudado em outro aparelho/aba).
  useEffect(() => {
    const aoVoltar = () => document.visibilityState === 'visible' && atualizar();
    document.addEventListener('visibilitychange', aoVoltar);
    return () => document.removeEventListener('visibilitychange', aoVoltar);
  }, [atualizar]);

  const valor = useMemo(() => ({ quantidade, informarDoMes, atualizar }), [quantidade, informarDoMes, atualizar]);
  return <PendentesContext.Provider value={valor}>{children}</PendentesContext.Provider>;
}

/** Número "a pagar" do menu (ver o topo do arquivo). */
export function usePendentes() {
  const ctx = useContext(PendentesContext);
  if (!ctx) throw new Error('usePendentes precisa estar dentro de <PendentesProvider>');
  return ctx;
}
