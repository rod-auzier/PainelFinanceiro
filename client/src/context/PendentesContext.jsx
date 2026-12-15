/**
 * PendentesContext — o número do aviso "N a pagar" do menu (pílula na barra lateral, pontinho na barra
 * de baixo do celular): quantas despesas do MÊS SELECIONADO (context/MesSelecionadoContext.jsx) ainda
 * não estão pagas, contando as linhas calculadas "Outras compras no cartão" cuja fatura não está paga.
 * Meses fechados também contam (ex.: novembro com 1 pendente mostra "1 a pagar").
 *
 * De onde vem o número:
 *  1. GET /api/despesas/pendentes?mes=… (leitura leve, só do usuário logado) — sempre que o mês
 *     selecionado muda, ao trocar de página (com um pequeno atraso, para uma exclusão adiada já ter
 *     saído), ao voltar para a aba e quando a tela de Despesas avisa que salvou algo (`atualizar()`:
 *     paga/despaga, fatura paga, lote, criar, editar, excluir);
 *  2. NA HORA (otimista), pela própria tela de Despesas: a cada mudança na lista ela informa a contagem
 *     que tem na tela (`informarDoMes`). Ao marcar "paga" o número cai imediatamente; se o servidor
 *     falhar, a tela desfaz a mudança na lista e o número volta junto.
 * Respostas atrasadas são descartadas: de outro mês, ou de uma leitura que começou antes da última
 * mudança otimista (para não "voltar" um número velho por cima do novo).
 * Falha ao buscar: mantém o último número (o menu nunca mostra erro por causa disso).
 *
 * API (usePendentes()): { quantidade, mes, informarDoMes(mes, itens), atualizar() }
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../services/api.js';
import { useMesSelecionado } from '../hooks/useMesSelecionado.js';

const PendentesContext = createContext(null);

/** Atraso da releitura ao trocar de página (a exclusão adiada sai nesse mesmo momento). */
const ATRASO_RELEITURA = 800;

/** Mesma regra do servidor: pendente = não `paga` (linha calculada: fatura do cartão não paga). */
export const contarNaoPagas = (itens) => itens.filter((d) => !d.paga).length;

export function PendentesProvider({ children }) {
  const [mes] = useMesSelecionado();
  const [quantidade, setQuantidade] = useState(0);
  const mesRef = useRef(mes);
  mesRef.current = mes;
  const versao = useRef(0); // sobe a cada número otimista; leituras mais antigas são ignoradas

  const atualizar = useCallback(async () => {
    const pedido = { mes: mesRef.current, versao: versao.current };
    try {
      const { data } = await api.get('/despesas/pendentes', { params: { mes: pedido.mes } });
      // Só aplica se ainda é o mesmo mês e nada mudou na tela desde que a leitura começou.
      if (pedido.mes === mesRef.current && pedido.versao === versao.current) {
        setQuantidade(Number(data.quantidade) || 0);
      }
    } catch {
      /* mantém o último número */
    }
  }, []);

  /** A tela de Despesas informa a contagem da lista na tela (otimista) — só vale para o mês selecionado. */
  const informarDoMes = useCallback((mesDaLista, itens) => {
    if (mesDaLista !== mesRef.current) return;
    versao.current += 1;
    setQuantidade(contarNaoPagas(itens));
  }, []);

  // Mês selecionado mudou: lê na hora.
  useEffect(() => {
    atualizar();
  }, [mes, atualizar]);

  // Trocou de página: relê com um pequeno atraso.
  const { pathname } = useLocation();
  const primeiraPagina = useRef(true);
  useEffect(() => {
    if (primeiraPagina.current) {
      primeiraPagina.current = false; // a leitura inicial já veio do efeito do mês
      return undefined;
    }
    const id = setTimeout(atualizar, ATRASO_RELEITURA);
    return () => clearTimeout(id);
  }, [pathname, atualizar]);

  // Voltou para a aba (pode ter mudado em outro aparelho/aba).
  useEffect(() => {
    const aoVoltar = () => document.visibilityState === 'visible' && atualizar();
    document.addEventListener('visibilitychange', aoVoltar);
    return () => document.removeEventListener('visibilitychange', aoVoltar);
  }, [atualizar]);

  const valor = useMemo(() => ({ quantidade, mes, informarDoMes, atualizar }), [quantidade, mes, informarDoMes, atualizar]);
  return <PendentesContext.Provider value={valor}>{children}</PendentesContext.Provider>;
}

/** Número "a pagar" do menu (ver o topo do arquivo). */
export function usePendentes() {
  const ctx = useContext(PendentesContext);
  if (!ctx) throw new Error('usePendentes precisa estar dentro de <PendentesProvider>');
  return ctx;
}
