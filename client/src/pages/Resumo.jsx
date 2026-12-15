/**
 * Tela de Resumo (rota `/resumo`, dentro do <Layout>).
 *
 * Só APRESENTAÇÃO e leitura: nenhuma regra de cálculo nova. Os números vêm da API (os mesmos de
 * sempre) e não exige preencher nada.
 *
 * Dados carregados ao abrir/trocar o mês:
 *  - GET /api/resumo?mes=AAAA-MM     → totais do mês (receitas, despesas, saldo);
 *  - GET /api/despesas?mes=AAAA-MM   → despesas do mês (rosca por categoria e "maiores");
 *  - GET /api/resumo?mes=<anterior>  → totais do mês anterior, para as comparações. Só é pedido
 *    quando existe mês anterior (nunca em outubro/2026 — MES_INICIAL) E o mês exibido já está
 *    FECHADO (anterior ao mês atual, fuso America/Fortaleza — `mesFechado` em lib/mes.js). No mês
 *    em andamento e nos futuros NÃO há comparação em nenhum card (o mês ainda não terminou, então
 *    comparar seria enganoso). Se a chamada falhar, as comparações simplesmente não aparecem.
 * Depois que essas chegam (o mês já foi aberto e os fixos dele sincronizados), uma 2ª leva, que não
 * segura a tela:
 *  - GET /api/resumo/evolucao?meses=N&ate=… → série do mini gráfico "Evolução" (mesmos totais do
 *    card do mês, calculados pela mesma função no servidor). Termina no mês ATUAL quando o mês
 *    exibido cabe na janela de N meses (assim o mês em andamento aparece); senão, no mês exibido;
 *  - GET /api/metas → a meta em destaque (próxima a concluir, mesmo cálculo da aba Metas).
 * Pedidas DEPOIS da 1ª leva de propósito: não disputam com ela a sincronização dos fixos.
 *
 * Layout (gap de 20px):
 *  - cabeçalho com o seletor de mês — FIXO no topo no celular (sticky), com botões de 44px;
 *  - linha 1 (telas largas, `xl`): card "Saldo final" flexível (com Evolução | Meta dentro) +
 *    coluna de 440px com "Total de receitas" e "Total de despesas";
 *  - linha 2: "Despesas por categoria" | "Maiores despesas do mês", duas colunas iguais (`md`+);
 *  - celular: UMA coluna, nesta ordem: Saldo final, Receitas, Despesas, Categorias, Maiores
 *    despesas (dentro do Saldo, Evolução e Meta empilham). Sem rolagem horizontal.
 *
 * No card de despesas, "Pago / Falta pagar" + barra fina (campos `totalPago` e `faltaPagar` de
 * GET /api/resumo; só informativo, o saldo usa todas as despesas).
 *
 * Componentes: ResumoSaldoCard (+ EvolucaoMini e MetaDestaque), ResumoTotalCard, CategoriasDonut,
 * MaioresDespesas.
 * Aviso discreto "N fixos adicionados" quando o servidor gerou os fixos do mês ao abri-lo.
 *
 * Não recebe props. Autenticação já garantida pelo <Layout>.
 */
import { useEffect, useRef, useState } from 'react';
import { api } from '../services/api.js';
import { brl } from '../lib/format.js';
import { useMesSelecionado } from '../hooks/useMesSelecionado.js';
import { DURACAO_AVISO_FIXOS, MES_INICIAL, deslocarMes, mensagemFixosGerados, mesAtual, mesFechado, nomeDoMes } from '../lib/mes.js';
import { ordenarMetas } from '../lib/metas.js';
import { metaEmDestaque } from '../lib/resumo.js';
import EvolucaoMini from '../components/EvolucaoMini.jsx';
import MetaDestaque from '../components/MetaDestaque.jsx';
import CategoriasDonut from '../components/CategoriasDonut.jsx';
import MaioresDespesas from '../components/MaioresDespesas.jsx';
import ResumoSaldoCard from '../components/ResumoSaldoCard.jsx';
import ResumoTotalCard from '../components/ResumoTotalCard.jsx';
import SeletorMes from '../components/SeletorMes.jsx';
import ResumoEsqueleto from '../components/ResumoEsqueleto.jsx';
import { useTransicaoMes } from '../hooks/useTransicaoMes.js';

export default function Resumo() {
  const [mes, setMes] = useMesSelecionado();
  const [resumo, setResumo] = useState(null); // { totalReceitas, totalDespesas, saldo }
  const [anterior, setAnterior] = useState(null); // totais do mês anterior (ou null)
  const [despesas, setDespesas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState(''); // "N fixos adicionados em <mês>" (sincronização ao abrir o mês)
  // 2ª leva (não segura a tela): só começa quando a 1ª leva do mês terminou (`mesAberto` = esse mês).
  const [mesAberto, setMesAberto] = useState(null);
  const [periodo, setPeriodo] = useState(6); // meses do gráfico de evolução (3 / 6 / 12)
  const [evolucao, setEvolucao] = useState(null); // série de /resumo/evolucao (null = carregando)
  const [erroEvolucao, setErroEvolucao] = useState('');
  const [destaqueMeta, setDestaqueMeta] = useState(null); // resultado de metaEmDestaque (null = carregando)
  const [erroMeta, setErroMeta] = useState('');
  // O aviso dos fixos some sozinho depois de alguns segundos.
  useEffect(() => {
    if (!aviso) return undefined;
    const id = setTimeout(() => setAviso(''), DURACAO_AVISO_FIXOS);
    return () => clearTimeout(id);
  }, [aviso]);
  const mesAtualRef = useRef(mes); // mês exibido agora (para não mostrar aviso de outro mês)
  mesAtualRef.current = mes;
  // Fixos gerados no mês exibido, SOMADOS entre respostas: duas requisições simultâneas (ex.:
  // dois aparelhos) dividem a geração — uma cria as receitas e a outra as despesas.
  const geradosRef = useRef({ mes: null, total: 0 });

  useEffect(() => {
    let ativo = true;
    setCarregando(true);
    setErro('');
    (async () => {
      try {
        // Comparação só em mês FECHADO e que tenha anterior (o painel começa em MES_INICIAL, então
        // outubro/2026 nunca tem). Mês em andamento/futuro → sem mês anterior → cards sem a linha.
        const mesAnterior = mes > MES_INICIAL && mesFechado(mes) ? deslocarMes(mes, -1) : null;
        const [r1, r2, r3] = await Promise.all([
          api.get(`/resumo?mes=${mes}`),
          api.get(`/despesas?mes=${mes}`),
          // Falha no mês anterior não derruba a tela: só some a comparação.
          mesAnterior ? api.get(`/resumo?mes=${mesAnterior}`).catch(() => null) : Promise.resolve(null),
        ]);
        // O aviso só é ligado (nunca apagado por uma resposta posterior com 0 — o React em
        // desenvolvimento roda este efeito duas vezes) e só se ainda estamos no mesmo mês.
        // As DUAS chamadas do mês abrem-no e podem gerar fixos (/resumo gera receitas e
        // despesas; /despesas gera as despesas) — somamos o que cada uma criou. (O resumo do
        // mês anterior não entra: o aviso é só do mês exibido.)
        const geradosAgora = (r1.data.fixosGerados ?? 0) + (r2.data.fixosGerados ?? 0);
        if (geradosAgora > 0 && mesAtualRef.current === mes) {
          if (geradosRef.current.mes !== mes) geradosRef.current = { mes, total: 0 };
          geradosRef.current.total += geradosAgora;
          setAviso(mensagemFixosGerados(geradosRef.current.total, mes));
        }
        if (!ativo) return;
        setResumo(r1.data);
        // As linhas virtuais "Outras compras no cartão (nome)" (parte não detalhada de cada fatura,
        // categoria "Outros") entram na rosca e nas maiores despesas, como no total do Resumo.
        setDespesas([...(r2.data.despesas ?? []), ...(r2.data.linhasVirtuais ?? [])]);
        setAnterior(r3 ? r3.data : null);
        setMesAberto(mes); // libera a 2ª leva (evolução e meta)
      } catch (err) {
        if (ativo) setErro(err.response?.data?.message || 'Falha ao carregar o resumo.');
      } finally {
        if (ativo) setCarregando(false);
      }
    })();
    return () => {
      ativo = false;
    };
  }, [mes]);

  // Evolução: depois que o mês foi aberto, e de novo ao trocar o período.
  useEffect(() => {
    if (!mesAberto) return undefined;
    let ativo = true;
    const hoje = mesAtual();
    // Termina no mês atual se o mês exibido cabe na janela (o mês em andamento aparece); senão,
    // termina no mês exibido (ao olhar um mês antigo). O servidor nunca passa do mês atual.
    const ate = mesAberto > deslocarMes(hoje, -periodo) ? hoje : mesAberto;
    setEvolucao(null);
    setErroEvolucao('');
    api
      .get(`/resumo/evolucao?meses=${periodo}&ate=${ate}`)
      .then(({ data }) => ativo && setEvolucao(data.evolucao ?? []))
      .catch(() => ativo && setErroEvolucao('Não foi possível carregar a evolução.'));
    return () => {
      ativo = false;
    };
  }, [mesAberto, periodo]);

  // Meta em destaque: as metas não dependem do mês — basta buscar uma vez, depois da 1ª leva.
  const metasPedidas = useRef(false);
  useEffect(() => {
    if (!mesAberto || metasPedidas.current) return;
    metasPedidas.current = true;
    api
      .get('/metas')
      .then(({ data }) => setDestaqueMeta(metaEmDestaque(data.metas ?? [], ordenarMetas)))
      .catch(() => setErroMeta('Não foi possível carregar as metas.'));
  }, [mesAberto]);

  // O cabeçalho com o seletor de mês fica SEMPRE visível (também durante o carregamento), para
  // não "piscar" ao trocar de mês. No celular ele é FIXO no topo (sticky) enquanto se rola a
  // página; a margem negativa faz o fundo ocupar a largura toda. A partir de `md` volta ao normal.
  const cabecalho = (
    <div
      className="sticky top-0 z-10 -mx-4 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-bg px-4 py-2
                 sm:-mx-6 sm:px-6 md:static md:mx-0 md:border-0 md:bg-transparent md:p-0"
    >
      <h1 className="text-lg font-semibold">Resumo</h1>
      <SeletorMes
        mes={mes}
        onChange={(novo) => {
          setAviso(''); // o aviso é do mês que foi aberto; some ao trocar de mês
          setMes(novo);
        }}
      />
    </div>
  );

  // Troca de mês suave: fade + deslize de 8px quando os dados do novo mês chegam, sem a página mudar
  // de altura no meio (hooks/useTransicaoMes.js). Enquanto carrega, o ESQUELETO ocupa o lugar dos cards.
  const refMes = useTransicaoMes(mes, carregando);

  if (carregando || erro || !resumo) {
    return (
      <div className="space-y-6">
        {cabecalho}
        <div ref={refMes}>{erro ? <p className="text-negative">{erro}</p> : <ResumoEsqueleto />}</div>
      </div>
    );
  }

  const nomeAnterior = nomeDoMes(mes, -1);

  return (
    <div className="space-y-6">
      {cabecalho}
      <div ref={refMes} className="space-y-6">

      {/* Aviso discreto quando o servidor gerou os fixos do mês ao abri-lo. */}
      {aviso && (
        <p role="status" className="text-sm text-muted">
          {aviso}
        </p>
      )}

      {/* Linha 1: "Saldo final" flexível + coluna de 440px (receitas e despesas). Em telas menores
          que `xl` (1280px) tudo vira uma coluna — com o menu lateral, 440px + o saldo não caberiam. */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_440px]">
        <ResumoSaldoCard
          mes={mes}
          resumo={resumo}
          anterior={anterior}
          evolucao={<EvolucaoMini evolucao={evolucao} erro={erroEvolucao} periodo={periodo} onPeriodo={setPeriodo} mesExibido={mes} />}
          meta={<MetaDestaque destaque={destaqueMeta} erro={erroMeta} />}
        />

        <div className="grid gap-5">
          <ResumoTotalCard
            tipo="receita"
            valor={resumo.totalReceitas}
            anterior={anterior ? anterior.totalReceitas : null}
            nomeAnterior={nomeAnterior}
          />
          <ResumoTotalCard
            tipo="despesa"
            valor={resumo.totalDespesas}
            anterior={anterior ? anterior.totalDespesas : null}
            nomeAnterior={nomeAnterior}
            // Pago / falta pagar (informativo; o total acima continua somando TODAS as despesas).
            pagamento={{ pago: resumo.totalPago ?? 0, faltaPagar: resumo.faltaPagar ?? resumo.totalDespesas }}
            // Total já CORRIGIDO pelos cartões: avisa quanto dele veio das partes não detalhadas das faturas.
            nota={
              resumo.outrasComprasCartao > 0
                ? `inclui ${brl(resumo.outrasComprasCartao)} de outras compras nos cartões`
                : resumo.cartaoExcedeu
                  ? 'despesas de cartão passam do total de uma fatura informada'
                  : undefined
            }
          />
        </div>
      </div>

      {/* Linha 2, duas colunas iguais: rosca + lista | maiores despesas. `grid-cols-1` (= minmax(0,1fr)) no
          celular: a coluna não cresce além da tela por causa de um texto sem quebra (ex.: "não detalhado"). */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <CategoriasDonut despesas={despesas} />
        <MaioresDespesas despesas={despesas} />
      </div>
      </div>
    </div>
  );
}
