/**
 * Tela Porquinho (rota `/porquinho`, dentro do <Layout>): onde o dinheiro guardado está.
 *
 * O usuário cadastra CAIXINHAS — cada lugar onde guarda dinheiro, com nome e valor (ex.: "Caixinha
 * Nubank" R$ 10.000, "Carteira Binance" R$ 30.000). A soma delas substitui o antigo campo único
 * "Saldo inicial guardado" da aba Metas.
 *
 * LAYOUT — o MESMO esqueleto de Despesas e Receitas (peças de components/PaginaLancamentos.jsx):
 *   contêiner único (.container-pagina, até 1120px) → <CabecalhoPagina> ("Porquinho" + subtítulo,
 *   botão "+ Nova caixinha"; SEM seletor de mês — a página não é mensal) → <FaixaFormulario>
 *   recolhida (abre pelo botão; continua aberta depois de adicionar; Esc ou ✕ fecha) → <CorpoComPainel>:
 *   lista (1fr) num <CardLista> ("Caixinhas · N de 20" no topo, uma <CaixinhaItem> por linha, "Total"
 *   em verde no rodapé) + painel lateral de 340px (<GuardadoCard>). Em telas estreitas, uma coluna com
 *   o painel em cima da lista.
 *
 * Responsabilidades:
 *  - carregar, numa chamada só, as caixinhas E o total guardado (GET /api/caixinhas). Na 1ª vez,
 *    o servidor transforma o antigo saldo inicial numa caixinha "Saldo inicial" (o total não muda);
 *  - painel "Total guardado" (<GuardadoCard>): total = SOMA DAS CAIXINHAS (só isso; fechar um mês
 *    não muda o total), a barra empilhada com a proporção de cada uma, a média mensal e o mês em
 *    andamento como informação;
 *  - lista da maior para a menor (<CaixinhaItem>) com editar/excluir no hover, faixa "+ Nova
 *    caixinha" (Enter também adiciona) e estado vazio amigável;
 *  - ATUALIZAÇÃO OTIMISTA em criar, editar e excluir: a tela muda na hora e a API sincroniza; se a
 *    API falhar, volta ao estado anterior e mostra o erro. O total é DERIVADO da lista local
 *    (soma das caixinhas — a mesma regra do servidor), então acompanha cada mudança na hora.
 *
 * Responsivo: uma coluna no celular; botões e inputs com ≥ 44px; inputs em 16px (sem zoom no iOS).
 */
import { useMemo, useState } from 'react';
import { api } from '../services/api.js';
import { useRecurso } from '../hooks/useRecurso.js';
import GuardadoCard from '../components/GuardadoCard.jsx';
import Esqueleto, { LinhasEsqueleto, PainelEsqueleto } from '../components/Esqueleto.jsx';
import { ehErroDeRede, useAvisos } from '../context/AvisosContext.jsx';
import CaixinhaItem from '../components/CaixinhaItem.jsx';
import {
  BotoesFaixa,
  CAMPO_FAIXA,
  CabecalhoPagina,
  CardLista,
  CorpoComPainel,
  FaixaFormulario,
} from '../components/PaginaLancamentos.jsx';
import {
  NOME_CAIXINHA_MAX,
  coresDasCaixinhas,
  ordenarCaixinhas,
  somarCaixinhas,
  validarCaixinha,
} from '../lib/caixinhas.js';

const INPUT = CAMPO_FAIXA; // o mesmo campo da faixa de Despesas/Receitas

const mensagemDeErro = (err, padrao) => err.response?.data?.message || padrao;

export default function Porquinho() {
  const [guardado, setGuardado] = useState(null); // total guardado (formato de GET /api/guardado)
  const [limite, setLimite] = useState(20);
  const { itens: caixinhas, setItens: setCaixinhas, carregando, erro, recarregar } = useRecurso(
    '/caixinhas',
    'caixinhas',
    (data) => {
      setGuardado(data.guardado);
      if (data.limite) setLimite(data.limite);
    },
  );

  const [formAberto, setFormAberto] = useState(false); // faixa "+ Nova caixinha" (recolhida por padrão)
  const { avisarErro, adiarExclusao } = useAvisos(); // avisos com "Desfazer" (context/AvisosContext.jsx)
  const [nome, setNome] = useState('');
  const [valor, setValor] = useState('');
  const [erroAcao, setErroAcao] = useState('');

  // Derivados da lista local (seguem as mudanças otimistas na hora).
  const cores = useMemo(() => coresDasCaixinhas(caixinhas), [caixinhas]); // pela ordem de criação
  const ordenadas = useMemo(() => ordenarCaixinhas(caixinhas), [caixinhas]); // maior → menor
  const totalCaixinhas = useMemo(() => somarCaixinhas(caixinhas), [caixinhas]);
  const noLimite = caixinhas.length >= limite;

  /** Adiciona — OTIMISTA: entra na hora com um id provisório, trocado pelo real quando a API responde. */
  async function adicionar(e, retentativa = null) {
    e?.preventDefault();
    // No "Tentar de novo" os campos já foram devolvidos; usa os valores daquela tentativa.
    const r = retentativa ?? validarCaixinha(nome, valor);
    if (r.erro) return setErroAcao(r.erro);
    if (noLimite) return setErroAcao(`Limite de ${limite} caixinhas atingido.`);

    setErroAcao('');
    const provisoria = { _id: `tmp-${Date.now()}`, nome: r.nome, valor: r.valor };
    setCaixinhas((lista) => [...lista, provisoria]);
    setNome('');
    setValor('');
    try {
      const { data } = await api.post('/caixinhas', { nome: r.nome, valor: r.valor });
      setCaixinhas((lista) => lista.map((c) => (c._id === provisoria._id ? data.caixinha : c)));
    } catch (err) {
      setCaixinhas((lista) => lista.filter((c) => c._id !== provisoria._id)); // desfaz
      setNome(r.nome); // devolve o que foi digitado, para tentar de novo
      setValor(String(r.valor));
      // Rede: aviso vermelho "Não foi possível salvar. Tentar de novo"; recusa do servidor: a mensagem dele.
      if (ehErroDeRede(err)) avisarErro({ tentarDeNovo: () => adicionar(null, r) });
      else setErroAcao(mensagemDeErro(err, 'Não foi possível adicionar a caixinha.'));
    }
  }

  /** Edita nome/valor — OTIMISTA; se falhar, volta ao valor anterior e o erro aparece no item. */
  async function salvar(caixinha, dados) {
    setErroAcao('');
    setCaixinhas((lista) => lista.map((c) => (c._id === caixinha._id ? { ...c, ...dados } : c)));
    try {
      const { data } = await api.patch(`/caixinhas/${caixinha._id}`, dados);
      setCaixinhas((lista) => lista.map((c) => (c._id === caixinha._id ? data.caixinha : c)));
    } catch (err) {
      setCaixinhas((lista) => lista.map((c) => (c._id === caixinha._id ? caixinha : c)));
      throw err; // o <CaixinhaItem> continua em edição e mostra a mensagem
    }
  }

  /**
   * Exclui (já confirmado na linha) COM "DESFAZER": a caixinha sai da tela na hora (o total acompanha) e
   * o DELETE só vai ao servidor quando o aviso some, quando outro aviso entra ou ao trocar de página.
   * "Desfazer" devolve a caixinha à mesma posição e nada é enviado; falha do servidor também a devolve.
   */
  function excluir(caixinha) {
    setErroAcao('');
    const indice = caixinhas.findIndex((c) => c._id === caixinha._id);
    setCaixinhas((lista) => lista.filter((c) => c._id !== caixinha._id));
    const devolver = () =>
      setCaixinhas((lista) => (lista.some((c) => c._id === caixinha._id) ? lista : [...lista.slice(0, indice), caixinha, ...lista.slice(indice)]));
    adiarExclusao({
      mensagem: `Caixinha "${caixinha.nome}" excluída.`,
      url: `/caixinhas/${caixinha._id}`,
      aoDesfazer: devolver,
      aoFalhar: devolver,
    });
  }

  // Lista (card): "Caixinhas · N de 20" no topo, uma linha por caixinha e o "Total" no rodapé.
  const lista = carregando ? (
    // Esqueleto do card da lista (mesmas medidas: barra do topo, linhas e rodapé).
    <CardLista rotulo="Caixinhas" barra={<Esqueleto className="h-4 w-28" />} total={0} tom="positive" carregando>
      <LinhasEsqueleto n={4} />
    </CardLista>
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
  ) : (
    <CardLista
      rotulo="Caixinhas"
      barra={
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-medium">Caixinhas</h2>
          <p className="num text-xs text-muted">
            {caixinhas.length} de {limite}
          </p>
        </div>
      }
      total={caixinhas.length ? totalCaixinhas : null}
      tom="positive"
    >
      {caixinhas.length === 0 ? (
        /* Estado vazio amigável */
        <div className="p-6 text-center">
          <p className="font-medium">Nenhuma caixinha ainda</p>
          <p className="mt-1 text-sm text-muted">
            Cadastre cada lugar onde você guarda dinheiro — uma conta, uma corretora, a carteira — e
            o total guardado passa a somar todas elas.
          </p>
          <button
            type="button"
            onClick={() => setFormAberto(true)}
            className="mt-4 min-h-[44px] rounded bg-accent px-5 text-sm font-medium text-bg hover:opacity-90"
          >
            + Nova caixinha
          </button>
        </div>
      ) : (
        /* Da maior para a menor; editar/excluir no hover de cada linha. */
        <ul className="divide-y divide-border">
          {ordenadas.map((c) => (
            <CaixinhaItem
              key={c._id}
              caixinha={c}
              cor={cores.get(c._id)}
              onSalvar={salvar}
              onExcluir={excluir}
              pendente={String(c._id).startsWith('tmp-')} // ainda sem id real
            />
          ))}
        </ul>
      )}
    </CardLista>
  );

  return (
    // CONTÊINER ÚNICO (o mesmo de Despesas/Receitas): cabeçalho, faixa do formulário e corpo.
    <div className="container-pagina space-y-5">
      <CabecalhoPagina
        titulo="Porquinho"
        subtitulo="Onde seu dinheiro está guardado"
        rotuloNovo="+ Nova caixinha"
        formAberto={formAberto}
        onAlternarForm={() => setFormAberto((v) => !v)}
      />

      {/* Faixa "+ Nova caixinha": Nome | Valor | Adicionar ✕ numa linha (empilha no celular).
          <form>: Enter em qualquer campo também adiciona; continua aberta depois de adicionar. */}
      {formAberto && (
        <FaixaFormulario
          rotulo="Nova caixinha"
          onSubmit={adicionar}
          onFechar={() => setFormAberto(false)}
          classeGrade="sm:grid-cols-[minmax(0,1fr)_12rem_auto] sm:items-center"
        >
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Ex.: Caixinha Nubank"
            maxLength={NOME_CAIXINHA_MAX}
            aria-label="Nome da caixinha"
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
            aria-label="Valor da caixinha em reais"
            className={`${INPUT} num`}
          />
          <BotoesFaixa salvando={false} onFechar={() => setFormAberto(false)} />
          {noLimite && <p className="text-xs text-muted sm:col-span-full">Limite de {limite} caixinhas atingido.</p>}
        </FaixaFormulario>
      )}

      {erroAcao && (
        <p role="alert" className="text-sm text-negative">
          {erroAcao}
        </p>
      )}

      {/* Corpo: lista (1fr) + painel lateral (340px). Se o servidor não conseguiu calcular o total
          (`guardado: null`), o painel não aparece — as caixinhas continuam disponíveis. */}
      <CorpoComPainel
        rotuloPainel="Total guardado"
        painel={
          carregando ? (
            <PainelEsqueleto rotulo="Total guardado" />
          ) : (
          !erro &&
          guardado && <GuardadoCard guardado={guardado} totalCaixinhas={totalCaixinhas} caixinhas={ordenadas} cores={cores} />
          )
        }
        lista={lista}
      />
    </div>
  );
}
