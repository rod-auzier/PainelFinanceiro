/**
 * AvisosContext — avisos (toasts) com "Desfazer", num lugar SÓ para todo o painel.
 *
 * Fica no <Layout> (acima das páginas), então o aviso sobrevive a re-renderizações da página e sabe
 * quando o usuário troca de página. UM aviso por vez: um aviso novo substitui o anterior.
 *
 * API (useAvisos()):
 *  - avisar({ mensagem, desfazer? })
 *      Aviso comum. A ação JÁ aconteceu (ex.: "marcar como paga", feita de forma otimista); `desfazer`
 *      reverte (na tela e na API).
 *  - adiarExclusao({ mensagem, url, params?, aoDesfazer, aoConcluir?, aoFalhar? })
 *      REGRA DO DESFAZER PARA EXCLUSÕES: a página já tirou o item da tela; o DELETE `url` ao servidor
 *      só é enviado quando o aviso SOME (tempo esgotado ou ✕), quando outro aviso entra no lugar,
 *      quando o usuário troca de página/mês ou fecha a aba. Clicou em "Desfazer"? Nada é enviado e
 *      `aoDesfazer()` devolve o item à tela. Nenhuma "lixeira" no banco: até o envio, o item continua
 *      lá intacto; depois, é a exclusão normal de sempre.
 *      `aoConcluir(data)` roda depois do DELETE (ex.: recarregar a lista); `aoFalhar(err)` se o servidor
 *      recusar (a página devolve o item) — e aparece o aviso de erro com "Tentar de novo".
 *  - avisarErro({ mensagem?, tentarDeNovo? })
 *      Aviso VERMELHO discreto ("Não foi possível salvar." + "Tentar de novo"). Quem chama não apaga o
 *      que o usuário digitou.
 *  - enviarPendente()
 *      Envia já a exclusão adiada, se houver (as páginas chamam ao trocar de mês, para a lista do
 *      outro mês não trazer de volta o que acabou de ser excluído).
 *
 * Ao fechar a aba (pagehide), a exclusão pendente vai com `fetch(..., { keepalive: true })`, que o
 * navegador conclui mesmo com a página saindo. O token é o mesmo do cliente axios (services/api.js),
 * então o servidor continua filtrando por userId como em qualquer chamada.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../services/api.js';
import AvisoDesfazer from '../components/AvisoDesfazer.jsx';

const AvisosContext = createContext(null);

const MENSAGEM_ERRO = 'Não foi possível salvar.';
let proximoId = 1;

/** Monta a URL absoluta da API (para o envio com keepalive ao fechar a aba). */
function urlDaApi(url, params) {
  const base = import.meta.env.VITE_API_URL || '/api';
  const qs = params && Object.keys(params).length ? `?${new URLSearchParams(params)}` : '';
  return `${base}${url}${qs}`;
}

export function AvisosProvider({ children }) {
  const [aviso, setAviso] = useState(null); // { id, mensagem, tipo, acao }
  const pendente = useRef(null); // exclusão adiada: { id, url, params, aoConcluir, aoFalhar }
  const fns = useRef({}); // funções que se chamam entre si (evita dependências circulares)

  /** Envia a exclusão adiada (se houver). Nunca envia duas vezes: o pendente é limpo antes. */
  const enviarPendente = useCallback(() => {
    const p = pendente.current;
    if (!p) return Promise.resolve();
    pendente.current = null;
    return fns.current.excluirAgora(p);
  }, []);

  /** DELETE de uma exclusão (adiada ou "Tentar de novo"). */
  fns.current.excluirAgora = async (p) => {
    try {
      const { data } = await api.delete(p.url, { params: p.params });
      p.aoConcluir?.(data);
    } catch (err) {
      p.aoFalhar?.(err);
      fns.current.avisarErro({
        mensagem: err.response?.data?.message || 'Não foi possível excluir.',
        tentarDeNovo: () => fns.current.excluirAgora(p),
      });
    }
  };

  const mostrar = useCallback(
    (novo) => {
      enviarPendente(); // um aviso por vez: o anterior "vence" (exclusão adiada vai agora)
      const id = proximoId++;
      setAviso({ id, tipo: 'normal', acao: null, ...novo });
      return id;
    },
    [enviarPendente],
  );

  const avisar = useCallback(
    ({ mensagem, desfazer }) => mostrar({ mensagem, acao: desfazer ? { rotulo: 'Desfazer', executar: desfazer } : null }),
    [mostrar],
  );

  const avisarErro = useCallback(
    ({ mensagem = MENSAGEM_ERRO, tentarDeNovo } = {}) =>
      mostrar({ mensagem, tipo: 'erro', acao: tentarDeNovo ? { rotulo: 'Tentar de novo', executar: tentarDeNovo } : null }),
    [mostrar],
  );
  fns.current.avisarErro = avisarErro;

  const adiarExclusao = useCallback(
    ({ mensagem, url, params, aoDesfazer, aoConcluir, aoFalhar }) => {
      const id = mostrar({
        mensagem,
        acao: {
          rotulo: 'Desfazer',
          // Desfazer: cancela o envio (nada vai ao servidor) e devolve o item à tela.
          executar: () => {
            if (pendente.current?.id === id) pendente.current = null;
            aoDesfazer?.();
          },
        },
      });
      pendente.current = { id, url, params, aoConcluir, aoFalhar };
    },
    [mostrar],
  );

  /** O aviso sumiu: por tempo ou ✕ → envia a exclusão adiada; pela ação → a ação já cuidou dela. */
  const fechar = useCallback(
    (motivo) => {
      setAviso(null);
      if (motivo !== 'acao') enviarPendente();
    },
    [enviarPendente],
  );

  // Trocou de página: a exclusão adiada vai agora e o aviso some (o "Desfazer" era daquela tela).
  const { pathname } = useLocation();
  const paginaAnterior = useRef(pathname);
  useEffect(() => {
    if (paginaAnterior.current === pathname) return;
    paginaAnterior.current = pathname;
    enviarPendente();
    setAviso(null);
  }, [pathname, enviarPendente]);

  // Fechou a aba / recarregou: envia com keepalive (o axios seria cancelado com a página saindo).
  useEffect(() => {
    const aoSair = () => {
      const p = pendente.current;
      if (!p) return;
      pendente.current = null;
      const token = localStorage.getItem('token');
      fetch(urlDaApi(p.url, p.params), {
        method: 'DELETE',
        keepalive: true,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      }).catch(() => {});
    };
    window.addEventListener('pagehide', aoSair);
    return () => {
      window.removeEventListener('pagehide', aoSair);
      enviarPendente(); // saiu da área logada (ex.: "Sair"): não deixa exclusão para trás
    };
  }, [enviarPendente]);

  const valor = useMemo(
    () => ({ avisar, avisarErro, adiarExclusao, enviarPendente }),
    [avisar, avisarErro, adiarExclusao, enviarPendente],
  );

  return (
    <AvisosContext.Provider value={valor}>
      {children}
      {aviso && (
        <AvisoDesfazer key={aviso.id} mensagem={aviso.mensagem} tipo={aviso.tipo} acao={aviso.acao} onFechar={fechar} />
      )}
    </AvisosContext.Provider>
  );
}

/** Avisos do painel (ver API no topo do arquivo). */
export function useAvisos() {
  const ctx = useContext(AvisosContext);
  if (!ctx) throw new Error('useAvisos precisa estar dentro de <AvisosProvider>');
  return ctx;
}

/**
 * `true` quando a falha é TEMPORÁRIA — sem resposta (rede caiu, tempo esgotado) ou erro 5xx do
 * servidor/proxy: o caso do aviso vermelho "Não foi possível salvar. Tentar de novo". Recusas 4xx
 * (validação, limite) continuam com a mensagem do servidor junto do formulário.
 */
export const ehErroDeRede = (err) => !err?.response || err.response.status >= 500;
