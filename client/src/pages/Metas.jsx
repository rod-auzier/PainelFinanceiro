/**
 * Tela de Metas (rota `/metas`, dentro do <Layout>).
 *
 * LAYOUT — o MESMO esqueleto de Despesas, Receitas e Porquinho (components/PaginaLancamentos.jsx):
 *   contêiner único (.container-pagina, até 1120px) → <CabecalhoPagina> ("Metas" + "Quanto falta para
 *   cada objetivo", botão "+ Nova meta"; sem seletor de mês) → <FaixaFormulario> recolhida (Título |
 *   Valor | Acompanha | Adicionar ✕; continua aberta depois de adicionar; Esc ou ✕ fecha) →
 *   <CorpoComPainel>: lista (1fr) com UM CARD POR META, em coluna (<MetaItem>; editar/excluir no
 *   hover) + painel lateral de 340px (<MetasResumoCard>: total guardado, média e a próxima meta a
 *   concluir). Em telas estreitas, uma coluna com o painel em cima da lista.
 *
 * Responsabilidades:
 *  - mostrar, no painel lateral, o "Total guardado" e a "Média guardada por mês" (vêm junto
 *    de GET /api/metas), com o link "Ver Porquinho". O total = SOMA DAS CAIXINHAS (calculado
 *    no servidor, services/guardado.js); é o ponto de partida do progresso e da previsão das metas.
 *    As caixinhas ficam na aba Porquinho
 *    (o antigo campo "Saldo inicial guardado" deu lugar às caixinhas);
 *  - listar as metas (GET /api/metas via useRecurso). Cada meta pode ter um
 *    valor (R$); as que têm mostram barra de progresso, porcentagem e
 *    "R$ saldo / R$ valor" (progresso = min(saldo acompanhado / valor, 100%) — caixinha ou total guardado);
 *  - criar meta (POST /api/metas) com título e valor OPCIONAL — botão
 *    "Adicionar" ou Enter (o campo está num <form>);
 *  - editar título e valor de uma meta existente (PATCH /api/metas/:id) — lápis;
 *  - marcar/desmarcar como concluída (PATCH) com ATUALIZAÇÃO OTIMISTA: o checkbox
 *    muda na hora; se a API falhar, volta ao estado anterior e mostra o erro.
 *    Além disso o SERVIDOR conclui sozinho a meta quando o total atinge o valor
 *    (sem impedir marcar/desmarcar à mão);
 *  - excluir meta (DELETE /api/metas/:id), também otimista, com reversão;
 *  - contador "X de Y concluídas"; ORDEM (regra única em lib/metas.js): pendentes primeiro,
 *    concluídas embaixo; em cada grupo, do menor para o maior valor (5 mil, 10 mil, 15 mil…),
 *    e as metas sem valor por último, a mais antiga primeiro. A lista se reorganiza sozinha
 *    ao marcar, desmarcar, editar ou adicionar (a ordem é derivada do estado);
 *  - PREVISÃO: abaixo da barra de cada meta com valor ainda não atingido, "No ritmo atual, chega em
 *    mar/2027" (ou "Sem previsão no ritmo atual" se a média mensal guardada é ≤ 0); sem mês
 *    fechado não mostra nada. Cálculo em lib/previsao.js, com a média que a API devolve;
 *  - mensagem amigável quando não há metas, com o botão "+ Nova meta" em destaque.
 *
 *  - META VINCULADA A CAIXINHA: cada meta acompanha o TOTAL GUARDADO (padrão; todas as antigas) ou uma
 *    CAIXINHA específica (`caixinhaId`). O servidor devolve em cada meta o `acompanhamento` pronto (saldo,
 *    progresso e previsão — services/metas.js) e a lista de caixinhas; aqui só exibimos e trocamos: no
 *    formulário (Total guardado | Caixinha específica) e no "trocar ▾" do card. A previsão de uma meta
 *    ligada a caixinha é APROXIMADA ("~"), porque a média mensal é do painel inteiro;
 *
 * Não recebe props. Autenticação já garantida pelo <Layout>.
 * Cores/tipografia: tokens do tema (ver `src/index.css`).
 */
import { useCallback, useMemo, useState } from 'react';
import { api } from '../services/api.js';
import { useRecurso } from '../hooks/useRecurso.js';
import MetaItem from '../components/MetaItem.jsx';
import MetasResumoCard from '../components/MetasResumoCard.jsx';
import Esqueleto, { CarregandoSr, PainelEsqueleto } from '../components/Esqueleto.jsx';
import { ehErroDeRede, useAvisos } from '../context/AvisosContext.jsx';
import {
  BotoesFaixa,
  CAMPO_FAIXA,
  CabecalhoPagina,
  CorpoComPainel,
  FaixaFormulario,
} from '../components/PaginaLancamentos.jsx';
import SeletorAcompanhamento from '../components/SeletorAcompanhamento.jsx';
import { ordenarMetas } from '../lib/metas.js';
import { coresDasCaixinhas } from '../lib/caixinhas.js';

// 16px (`text-base`) evita o zoom automático do iOS; 44px = área de toque.
const INPUT = CAMPO_FAIXA; // o mesmo campo da faixa de Despesas/Receitas/Porquinho

const TITULO_MAX = 200; // mesmo limite do backend (models/Meta.js)

const mensagemDeErro = (err, padrao) => err.response?.data?.message || padrao;

export default function Metas() {
  const [guardado, setGuardado] = useState(null); // { totalCaixinhas, saldoAcumulado, total, mesesFechados, mediaMensal, emAndamento }
  const [formAberto, setFormAberto] = useState(false); // faixa "+ Nova meta" (recolhida por padrão)
  const { avisarErro, adiarExclusao } = useAvisos(); // avisos com "Desfazer" (context/AvisosContext.jsx)
  const [titulo, setTitulo] = useState('');
  const [valor, setValor] = useState('');
  const [vinculo, setVinculo] = useState(''); // nova meta: '' = total guardado; senão id da caixinha
  const [caixinhas, setCaixinhas] = useState([]); // caixinhas do usuário (vêm junto de GET /api/metas)
  const [adicionando, setAdicionando] = useState(false);
  const [erroAcao, setErroAcao] = useState('');

  /** Busca o total guardado em GET /api/guardado (usado só como reserva, ver abaixo). */
  const carregarGuardado = useCallback(async () => {
    try {
      const { data } = await api.get('/guardado');
      setGuardado(data);
    } catch (err) {
      setErroAcao(mensagemDeErro(err, 'Não foi possível carregar o total guardado.'));
    }
  }, []);

  // UMA chamada só: GET /api/metas já devolve as metas E o total guardado (meses fechados).
  // (Duas chamadas simultâneas — metas + guardado — disputavam a geração de fixos no servidor.)
  // Só se o servidor não conseguiu calcular o total (`guardado: null`) buscamos em separado.
  const { itens: metas, setItens: setMetas, carregando, erro, recarregar } = useRecurso(
    '/metas',
    'metas',
    (data) => {
      if (data.guardado) setGuardado(data.guardado);
      else carregarGuardado();
      setCaixinhas(data.caixinhas ?? []);
    },
  );

  // Pendentes primeiro, concluídas embaixo; em cada grupo, do menor para o maior valor (metas
  // sem valor por último, a mais antiga primeiro). A regra mora em lib/metas.js e é DERIVADA do
  // estado (`metas`): qualquer mudança — marcar, desmarcar, editar, adicionar, inclusive as
  // atualizações otimistas — reorganiza a lista automaticamente.
  const { pendentes, concluidas } = useMemo(() => ordenarMetas(metas), [metas]);

  /** Cria a meta (valor opcional). Espera a resposta (precisa do `_id` real) e põe no topo. */
  async function adicionar(e) {
    e?.preventDefault(); // sem evento quando é o "Tentar de novo" do aviso
    const texto = titulo.trim();
    if (!texto || adicionando) return;

    const corpo = { titulo: texto };
    if (valor.trim() !== '') {
      const n = Number(valor);
      if (Number.isNaN(n) || n <= 0) {
        setErroAcao('O valor da meta deve ser maior que zero (ou deixe em branco).');
        return;
      }
      corpo.valorAlvo = n;
    }
    if (vinculo) corpo.caixinhaId = vinculo; // meta que acompanha uma caixinha específica

    setErroAcao('');
    setAdicionando(true);
    try {
      const { data } = await api.post('/metas', corpo);
      setMetas((atual) => [data.meta, ...atual]); // já vem sincronizada (pode nascer concluída)
      setTitulo('');
      setValor('');
      setVinculo('');
    } catch (err) {
      // Rede: aviso vermelho com "Tentar de novo" (os campos continuam preenchidos).
      if (ehErroDeRede(err)) avisarErro({ tentarDeNovo: () => adicionar() });
      else setErroAcao(mensagemDeErro(err, 'Não foi possível adicionar a meta.'));
    } finally {
      setAdicionando(false);
    }
  }

  /** Marca/desmarca. OTIMISTA: muda na hora e sincroniza com a API. */
  async function alternar(meta) {
    const novo = !meta.concluida;
    const aplicar = (v) => (atual) => atual.map((m) => (m._id === meta._id ? { ...m, concluida: v } : m));

    setErroAcao('');
    setMetas(aplicar(novo)); // 1) atualiza a tela imediatamente
    try {
      await api.patch(`/metas/${meta._id}`, { concluida: novo }); // 2) sincroniza
    } catch (err) {
      setMetas(aplicar(!novo)); // 3) falhou: volta ao estado anterior
      avisarErro({ mensagem: mensagemDeErro(err, 'Não foi possível salvar a meta.'), tentarDeNovo: () => alternar(meta) });
    }
  }

  /**
   * Exclui COM "DESFAZER": a meta some da tela na hora e o DELETE só vai ao servidor quando o aviso
   * some, quando outro aviso entra ou ao trocar de página. "Desfazer" (ou falha do servidor) a devolve
   * — a posição é recalculada pela regra de ordenação (lib/metas.js).
   */
  function excluir(meta) {
    setErroAcao('');
    setMetas((atual) => atual.filter((m) => m._id !== meta._id));
    const devolver = () => setMetas((atual) => (atual.some((m) => m._id === meta._id) ? atual : [...atual, meta]));
    adiarExclusao({
      mensagem: `Meta "${meta.titulo}" excluída.`,
      url: `/metas/${meta._id}`,
      aoDesfazer: devolver,
      aoFalhar: devolver,
    });
  }

  /**
   * Salva título e valor editados (PATCH). Lança Error em caso de falha — o
   * <MetaItem> mostra a mensagem dentro do item. A resposta já vem sincronizada
   * (se o total atinge o novo valor, a meta volta concluída).
   */
  async function salvarEdicao(meta, { titulo: novoTitulo, valorAlvo, caixinhaId }) {
    const { data } = await api.patch(`/metas/${meta._id}`, { titulo: novoTitulo, valorAlvo, caixinhaId: caixinhaId || null });
    setMetas((atual) => atual.map((m) => (m._id === meta._id ? data.meta : m)));
  }

  /** "trocar ▾" do card: muda SÓ o que a meta acompanha ('' = total guardado). A resposta já vem recalculada. */
  async function trocarCaixinha(meta, caixinhaId) {
    const { data } = await api.patch(`/metas/${meta._id}`, { caixinhaId: caixinhaId || null });
    setMetas((atual) => atual.map((m) => (m._id === meta._id ? data.meta : m)));
  }

  // Cor de cada caixinha (pela ordem de criação — a mesma da aba Porquinho).
  const cores = useMemo(() => coresDasCaixinhas(caixinhas), [caixinhas]);

  const renderItem = (m) => (
    <MetaItem
      key={m._id}
      meta={m} // traz `acompanhamento` (saldo, progresso, previsão) calculado no servidor
      caixinhas={caixinhas}
      cores={cores}
      onAlternar={alternar}
      onExcluir={excluir}
      onSalvarEdicao={salvarEdicao}
      onTrocarCaixinha={trocarCaixinha}
    />
  );

  // Lista: um card por meta, em coluna — pendentes (menor valor primeiro) e, embaixo, as concluídas.
  const lista = carregando ? (
    // Esqueleto: três cards de meta (nome + saldo/alvo, "Acompanhando", barra, % e previsão).
    <div className="space-y-2" aria-busy="true">
      <CarregandoSr />
      {[0, 1, 2].map((i) => (
        <div key={i} className="rounded border border-border bg-surface p-3">
          <div className="flex min-h-[44px] items-center gap-3">
            <Esqueleto className="h-7 w-7 shrink-0" />
            <Esqueleto className="h-4 w-40" />
            <Esqueleto className="ml-auto hidden h-4 w-44 sm:block" />
          </div>
          <Esqueleto className="mt-2 h-3 w-56" />
          <Esqueleto className="mt-3 h-2 w-full rounded-full" />
          <div className="mt-2 flex justify-between">
            <Esqueleto className="h-3 w-10" />
            <Esqueleto className="h-3 w-28" />
          </div>
        </div>
      ))}
    </div>
  ) : erro ? (
    <div className="space-y-2">
      <p role="alert" className="text-negative">
        {erro}
      </p>
      <button
        type="button"
        onClick={() => recarregar()}
        className="min-h-[44px] rounded border border-border bg-surface px-4 text-sm text-fg hover:border-accent hover:text-accent"
      >
        Tentar de novo
      </button>
    </div>
  ) : metas.length === 0 ? (
    /* Estado vazio: mensagem curta + "+ Nova meta" em destaque. */
    <div className="rounded border border-border bg-surface p-6 text-center">
      <p className="font-medium">Nenhuma meta por aqui ainda</p>
      <p className="mt-1 text-sm text-muted">Com um valor, a meta ganha barra de progresso e previsão.</p>
      <button
        type="button"
        onClick={() => setFormAberto(true)}
        className="mt-4 min-h-[44px] rounded bg-accent px-5 text-sm font-medium text-bg hover:opacity-90"
      >
        + Nova meta
      </button>
    </div>
  ) : (
    <div className="space-y-5">
      {pendentes.length > 0 && <ul className="space-y-2">{pendentes.map(renderItem)}</ul>}

      {/* Concluídas ficam embaixo, sob um rótulo discreto. */}
      {concluidas.length > 0 && (
        <section>
          <h2 className="mb-2 text-xs uppercase tracking-wide text-muted">Concluídas</h2>
          <ul className="space-y-2">{concluidas.map(renderItem)}</ul>
        </section>
      )}
    </div>
  );

  return (
    // CONTÊINER ÚNICO (o mesmo de Despesas/Receitas/Porquinho): cabeçalho, faixa do formulário e corpo.
    <div className="container-pagina space-y-5">
      <CabecalhoPagina
        titulo="Metas"
        subtitulo="Quanto falta para cada objetivo"
        rotuloNovo="+ Nova meta"
        formAberto={formAberto}
        onAlternarForm={() => setFormAberto((v) => !v)}
      />

      {/* Faixa "+ Nova meta": Título | Valor (opcional) | Acompanha | Adicionar ✕ — uma linha nas telas
          largas, empilhada no celular. Enter dentro de um input envia o <form>. */}
      {formAberto && (
        <FaixaFormulario
          rotulo="Nova meta"
          onSubmit={adicionar}
          onFechar={() => setFormAberto(false)}
          classeGrade="sm:grid-cols-2 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,0.7fr)_minmax(0,1.3fr)_auto] xl:items-start"
        >
          <input
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder="Escreva uma meta…"
            maxLength={TITULO_MAX}
            aria-label="Nova meta"
            className={INPUT}
            autoFocus
          />
          <input
            type="number"
            step="0.01"
            min="0"
            inputMode="decimal"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            placeholder="Valor (R$)"
            aria-label="Valor da meta em reais (opcional)"
            className={`${INPUT} num`}
          />
          {/* O que a nova meta acompanha (padrão: total guardado). Só faz diferença em meta com valor. */}
          <div className="sm:col-span-2 xl:col-span-1">
            <SeletorAcompanhamento valor={vinculo} onChange={setVinculo} caixinhas={caixinhas} cores={cores} />
          </div>
          <BotoesFaixa salvando={adicionando} onFechar={() => setFormAberto(false)} className="sm:col-span-2 xl:col-span-1" />
        </FaixaFormulario>
      )}

      {erroAcao && (
        <p role="alert" className="text-sm text-negative">
          {erroAcao}
        </p>
      )}

      {/* Corpo: lista (1fr) + painel lateral "Resumo" (340px). */}
      <CorpoComPainel
        rotuloPainel="Resumo das metas"
        painel={carregando ? <PainelEsqueleto rotulo="Resumo" /> : !erro && <MetasResumoCard guardado={guardado} metas={metas} concluidas={concluidas.length} />}
        lista={lista}
      />
    </div>
  );
}
