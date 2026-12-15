/**
 * EvolucaoMini — bloco "EVOLUÇÃO" dentro do card "Saldo final" do Resumo: mini gráfico mês a mês.
 *
 * Props:
 *  - evolucao   {Array<{ mes, receitas, despesas, sobrou, status: 'fechado'|'andamento' }> | null}
 *               série de GET /api/resumo/evolucao (do mais antigo ao mais recente). `null` = carregando.
 *  - erro       {string}   mensagem se a série não pôde ser carregada (o resto do Resumo segue normal).
 *  - periodo    {3|6|12}   quantos meses (no máximo) estão sendo mostrados.
 *  - onPeriodo  {(n) => void}  troca o período (o chip alterna 3 → 6 → 12; "ver completo →" vai a 12).
 *  - mesExibido {string}   mês aberto no Resumo ("AAAA-MM"): o rótulo dele fica em destaque no eixo.
 *
 * O gráfico (SVG feito à mão, sem biblioteca — como a rosca):
 *  - barras AGRUPADAS por mês: receitas (verde) e despesas (vermelho), finas, topo arredondado de 4px,
 *    2px de espaço entre as duas do mesmo mês;
 *  - LINHA dourada com pontos para "Sobrou" (receitas − despesas);
 *  - UM eixo só, em R$ (barras e linha na mesma escala; se algum mês ficou negativo, o eixo desce
 *    abaixo de zero e a linha de zero fica marcada);
 *  - mês EM ANDAMENTO: sem lançamentos → contorno tracejado com "em andamento"; com lançamentos →
 *    barras mais claras (opacidade ~45%), porque o mês ainda não terminou;
 *  - TOOLTIP ao passar o mouse (ou focar com Tab) num mês: "Outubro 2026 · fechado" + Receitas,
 *    Despesas e Sobrou em fonte mono;
 *  - "ver como tabela" troca o gráfico por uma tabelinha com os mesmos números (acessibilidade).
 * Com só um mês de dados, uma nota cinza explica que o gráfico cresce com o tempo.
 * A largura acompanha o card (ResizeObserver); a altura é fixa.
 */
import { useEffect, useRef, useState } from 'react';
import { brl } from '../lib/format.js';
import Money from './Money.jsx';
import Esqueleto, { CarregandoSr } from './Esqueleto.jsx';

const ALTURA = 150; // altura total do SVG (px)
const PAD = { topo: 10, base: 20, dir: 6 }; // margens internas; a esquerda depende dos rótulos do eixo
const ESPACO_BARRAS = 2; // vão entre a barra de receitas e a de despesas do mesmo mês
const RAIO_TOPO = 4; // arredondamento do topo das barras

const COR = { receitas: '#3ECF8E', despesas: '#E2604A', sobrou: '#D4A24C' }; // = tokens positive/negative/accent

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MESES_LONGOS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const partes = (mes) => mes.split('-').map(Number); // "2026-10" → [2026, 10]
const mesCurto = (mes) => MESES_CURTOS[partes(mes)[1] - 1];
/** "2026-10" → "Outubro 2026" (cabeçalho do tooltip e da tabela). */
const mesLongo = (mes) => `${MESES_LONGOS[partes(mes)[1] - 1]} ${partes(mes)[0]}`;

/** Mês em andamento ainda sem nenhum lançamento (desenhado só com o contorno tracejado). */
const vazioEmAndamento = (p) => p.status === 'andamento' && !p.receitas && !p.despesas;

/** Rótulo curto do eixo: 6000 → "R$ 6 mil", 7500 → "R$ 7,5 mil", 500 → "R$ 500", -1000 → "-R$ 1 mil". */
function rotuloEixo(v) {
  const abs = Math.abs(v);
  const texto = abs >= 1000 ? `${(abs / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : abs.toLocaleString('pt-BR', { maximumFractionDigits: 0 });
  return `${v < 0 ? '-' : ''}R$ ${texto}`;
}

/** Passo "redondo" (1, 2, 2,5 ou 5 × 10^k) para ~3 divisões do eixo. */
function passoRedondo(intervalo) {
  const bruto = intervalo / 3;
  const base = 10 ** Math.floor(Math.log10(bruto));
  return [1, 2, 2.5, 5, 10].map((m) => m * base).find((p) => p >= bruto);
}

/** Escala do eixo único: marcas (ticks) e função valor → y. Inclui sempre o zero. */
function escala(pontos, altPlot) {
  const valores = pontos.flatMap((p) => [p.receitas, p.despesas, p.sobrou]);
  const maxBruto = Math.max(0, ...valores);
  const minBruto = Math.min(0, ...valores);
  const passo = passoRedondo(maxBruto - minBruto || 1);
  const min = Math.floor(minBruto / passo) * passo;
  const max = Math.max(Math.ceil(maxBruto / passo) * passo, min + passo);
  const ticks = [];
  for (let t = min; t <= max + passo / 2; t += passo) ticks.push(Math.round(t * 100) / 100);
  const y = (v) => PAD.topo + ((max - v) / (max - min)) * altPlot;
  return { ticks, y };
}

/** Caminho SVG de uma barra que sobe de `y0` até `y`, com o topo arredondado. */
function caminhoBarra(x, largura, y, y0) {
  const altura = y0 - y;
  if (altura <= 0) return '';
  const r = Math.min(RAIO_TOPO, largura / 2, altura);
  return `M${x},${y0} L${x},${y + r} Q${x},${y} ${x + r},${y} L${x + largura - r},${y} Q${x + largura},${y} ${x + largura},${y + r} L${x + largura},${y0} Z`;
}

/** Largura do contêiner (px), atualizada quando o card muda de tamanho. */
function useLargura() {
  const ref = useRef(null);
  const [largura, setLargura] = useState(0);
  useEffect(() => {
    if (!ref.current) return undefined;
    const obs = new ResizeObserver(([entrada]) => setLargura(Math.floor(entrada.contentRect.width)));
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);
  return [ref, largura];
}

/** O gráfico em si (barras + linha + eixo + tooltip). */
function Grafico({ pontos, mesExibido }) {
  const [ref, largura] = useLargura();
  const [foco, setFoco] = useState(null); // índice do mês com o tooltip aberto

  const altPlot = ALTURA - PAD.topo - PAD.base;
  const { ticks, y } = escala(pontos, altPlot);
  // Margem esquerda = largura do maior rótulo do eixo (~6px por caractere em 10px mono) + folga.
  const esq = Math.max(...ticks.map((t) => rotuloEixo(t).length)) * 6 + 8;
  const plotW = Math.max(largura - esq - PAD.dir, 1);
  const grupoW = plotW / pontos.length;
  const barraW = Math.min(12, Math.max(4, grupoW * 0.18));
  const centro = (i) => esq + grupoW * (i + 0.5);
  const y0 = y(0);

  // Linha "Sobrou": só nos meses com lançamentos (o mês em andamento vazio não tem ponto).
  const pontosLinha = pontos.map((p, i) => ({ p, i })).filter(({ p }) => !vazioEmAndamento(p));
  const pFoco = foco == null ? null : pontos[foco];

  return (
    <div ref={ref} className="relative w-full">
      {largura > 0 && (
        <svg width={largura} height={ALTURA} role="img" aria-label="Gráfico de receitas, despesas e sobra por mês" className="block overflow-visible">
          {/* Eixo único em R$: linhas de grade + rótulos. A linha do zero fica mais forte. */}
          {ticks.map((t) => (
            <g key={t}>
              <line x1={esq} x2={largura - PAD.dir} y1={y(t)} y2={y(t)} stroke="var(--color-border)" strokeWidth={t === 0 ? 1.5 : 1} />
              <text x={esq - 6} y={y(t)} dy="0.32em" textAnchor="end" className="num" fontSize="10" fill="var(--color-muted)">
                {rotuloEixo(t)}
              </text>
            </g>
          ))}

          {pontos.map((p, i) => {
            const cx = centro(i);
            const emFoco = foco === i;
            const destaque = p.mes === mesExibido;
            return (
              <g key={p.mes}>
                {vazioEmAndamento(p) ? (
                  // Mês em andamento sem lançamentos: contorno tracejado + "em andamento" (se couber).
                  <g>
                    <rect
                      x={cx - Math.min(grupoW * 0.35, 26)}
                      y={PAD.topo + altPlot * 0.35}
                      width={Math.min(grupoW * 0.7, 52)}
                      height={Math.max(y0 - (PAD.topo + altPlot * 0.35), 8)}
                      rx="4"
                      fill="none"
                      stroke="var(--color-muted)"
                      strokeDasharray="3 3"
                    />
                    {grupoW >= 44 && (
                      <text x={cx} y={PAD.topo + altPlot * 0.35 - 6} textAnchor="middle" fontSize="9" fill="var(--color-muted)">
                        em andamento
                      </text>
                    )}
                  </g>
                ) : (
                  // Barras do mês; o mês em andamento (com lançamentos) fica mais claro.
                  <g opacity={p.status === 'andamento' ? 0.45 : 1}>
                    <path d={caminhoBarra(cx - ESPACO_BARRAS / 2 - barraW, barraW, y(p.receitas), y0)} fill={COR.receitas} />
                    <path d={caminhoBarra(cx + ESPACO_BARRAS / 2, barraW, y(p.despesas), y0)} fill={COR.despesas} />
                  </g>
                )}

                {/* Rótulo do mês (o mês aberto no Resumo em destaque). */}
                <text
                  x={cx}
                  y={ALTURA - 5}
                  textAnchor="middle"
                  fontSize="10"
                  fill={destaque ? 'var(--color-fg)' : 'var(--color-muted)'}
                  fontWeight={destaque ? 600 : 400}
                >
                  {mesCurto(p.mes)}
                </text>

                {/* Área invisível do mês: abre o tooltip no hover e no foco (teclado). */}
                <rect
                  x={esq + grupoW * i}
                  y={PAD.topo}
                  width={grupoW}
                  height={altPlot + PAD.base}
                  fill={emFoco ? 'var(--color-fg)' : 'transparent'}
                  fillOpacity={emFoco ? 0.04 : 0}
                  tabIndex={0}
                  aria-label={`${mesLongo(p.mes)}: receitas ${brl(p.receitas)}, despesas ${brl(p.despesas)}, sobrou ${brl(p.sobrou)}`}
                  className="cursor-default outline-none"
                  onPointerEnter={() => setFoco(i)}
                  onPointerLeave={() => setFoco(null)}
                  onFocus={() => setFoco(i)}
                  onBlur={() => setFoco(null)}
                />
              </g>
            );
          })}

          {/* Linha dourada "Sobrou" + pontos (por cima das barras; não captura o mouse). */}
          {pontosLinha.length > 1 && (
            <polyline
              points={pontosLinha.map(({ p, i }) => `${centro(i)},${y(p.sobrou)}`).join(' ')}
              fill="none"
              stroke={COR.sobrou}
              strokeWidth="2"
              strokeLinejoin="round"
              pointerEvents="none"
            />
          )}
          {pontosLinha.map(({ p, i }) => (
            <circle key={p.mes} cx={centro(i)} cy={y(p.sobrou)} r={foco === i ? 4 : 3} fill={COR.sobrou} stroke="var(--color-surface)" strokeWidth="1.5" pointerEvents="none" />
          ))}
        </svg>
      )}

      {/* Tooltip do mês em foco (acima do gráfico, sem sair do card). */}
      {pFoco && (
        <div
          role="tooltip"
          className="pointer-events-none absolute top-0 z-10 w-max min-w-[170px] rounded border border-border bg-bg px-3 py-2 text-xs shadow-lg"
          style={{
            left: Math.min(Math.max(centro(foco), 90), Math.max(largura - 90, 90)),
            transform: 'translate(-50%, -100%)',
          }}
        >
          <p className="mb-1 font-medium">
            {mesLongo(pFoco.mes)} · <span className="text-muted">{pFoco.status === 'fechado' ? 'fechado' : 'em andamento'}</span>
          </p>
          <LinhaTooltip cor={COR.receitas} rotulo="Receitas" valor={pFoco.receitas} />
          <LinhaTooltip cor={COR.despesas} rotulo="Despesas" valor={pFoco.despesas} />
          <LinhaTooltip cor={COR.sobrou} rotulo="Sobrou" valor={pFoco.sobrou} tone="auto" />
        </div>
      )}
    </div>
  );
}

function LinhaTooltip({ cor, rotulo, valor, tone = 'plain' }) {
  return (
    <p className="flex items-center justify-between gap-4 text-muted">
      <span className="inline-flex items-center gap-1.5">
        <i aria-hidden="true" className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: cor }} />
        {rotulo}
      </span>
      <Money value={valor} tone={tone} className={tone === 'plain' ? 'text-fg' : ''} />
    </p>
  );
}

/** A mesma série em tabela (alternativa acessível ao gráfico). */
function Tabela({ pontos }) {
  return (
    <table className="w-full text-xs">
      <caption className="sr-only">Receitas, despesas e sobra por mês</caption>
      <thead>
        <tr className="text-left text-muted">
          <th scope="col" className="py-1 font-normal">Mês</th>
          <th scope="col" className="py-1 text-right font-normal">Receitas</th>
          <th scope="col" className="py-1 text-right font-normal">Despesas</th>
          <th scope="col" className="py-1 text-right font-normal">Sobrou</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {pontos.map((p) => (
          <tr key={p.mes}>
            <th scope="row" className="py-1.5 text-left font-normal">
              {mesLongo(p.mes)}
              {p.status === 'andamento' && <span className="ml-1 text-muted">(em andamento)</span>}
            </th>
            <td className="py-1.5 text-right"><Money value={p.receitas} tone="positive" /></td>
            <td className="py-1.5 text-right"><Money value={p.despesas} tone="negative" /></td>
            <td className="py-1.5 text-right"><Money value={p.sobrou} tone="auto" /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const PROXIMO_PERIODO = { 3: 6, 6: 12, 12: 3 }; // o chip alterna 3 → 6 → 12 → 3

export default function EvolucaoMini({ evolucao, erro, periodo, onPeriodo, mesExibido }) {
  const [comoTabela, setComoTabela] = useState(false);
  const pontos = evolucao ?? [];
  const mesesComDados = pontos.filter((p) => p.receitas || p.despesas).length;

  return (
    <div className="min-w-0">
      {/* Cabeçalho: rótulo, chip do período e "ver completo →". */}
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <p className="text-xs uppercase tracking-wide text-muted">Evolução</p>
        <button
          type="button"
          onClick={() => onPeriodo(PROXIMO_PERIODO[periodo])}
          className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted transition-colors hover:text-fg"
          aria-label={`Período: ${periodo} meses (clique para trocar)`}
        >
          {periodo} meses
        </button>
        {/* Por enquanto "ver completo" só amplia o período aqui mesmo (12 meses). */}
        <button
          type="button"
          onClick={() => onPeriodo(periodo === 12 ? 6 : 12)}
          className="ml-auto text-xs text-accent hover:underline"
        >
          {periodo === 12 ? '← ver menos' : 'ver completo →'}
        </button>
      </div>

      {erro ? (
        <p className="text-sm text-muted">{erro}</p>
      ) : evolucao == null ? (
        // Esqueleto do gráfico: mesma altura do SVG + a linha da legenda (a tela não pula ao chegar).
        <div aria-busy="true">
          <CarregandoSr texto="Carregando a evolução…" />
          <Esqueleto className="w-full" style={{ height: ALTURA }} />
          <Esqueleto className="mt-1 h-3 w-48" />
        </div>
      ) : pontos.length === 0 ? (
        <p className="text-sm text-muted">Sem dados para mostrar.</p>
      ) : comoTabela ? (
        <Tabela pontos={pontos} />
      ) : (
        <>
          <Grafico pontos={pontos} mesExibido={mesExibido} />
          {/* Legenda compacta. */}
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1"><i aria-hidden="true" className="inline-block h-2 w-2 rounded-sm" style={{ backgroundColor: COR.receitas }} />Receitas</span>
            <span className="inline-flex items-center gap-1"><i aria-hidden="true" className="inline-block h-2 w-2 rounded-sm" style={{ backgroundColor: COR.despesas }} />Despesas</span>
            <span className="inline-flex items-center gap-1"><i aria-hidden="true" className="inline-block h-0.5 w-3" style={{ backgroundColor: COR.sobrou }} />Sobrou</span>
          </div>
        </>
      )}

      {evolucao != null && !erro && pontos.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          {mesesComDados <= 1 ? (
            <p className="text-[11px] text-muted">O gráfico ganha mais barras conforme os meses passam.</p>
          ) : (
            <span />
          )}
          <button type="button" onClick={() => setComoTabela((v) => !v)} className="text-[11px] text-muted underline-offset-2 hover:text-fg hover:underline">
            {comoTabela ? 'ver como gráfico' : 'ver como tabela'}
          </button>
        </div>
      )}
    </div>
  );
}
