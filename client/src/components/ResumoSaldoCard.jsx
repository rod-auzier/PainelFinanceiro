/**
 * ResumoSaldoCard — card PRINCIPAL do Resumo: o saldo do mês em destaque, com a evolução e a meta.
 *
 * Props:
 *  - mes      {string}   mês exibido, "AAAA-MM".
 *  - resumo   {{ totalReceitas: number, totalDespesas: number, saldo: number }}  totais do mês.
 *  - anterior {{ saldo: number } | null}  resumo do mês ANTERIOR, ou `null` quando não há
 *             comparação: outubro/2026 (MES_INICIAL — não existe mês anterior), mês em andamento
 *             ou futuro (a tela só compara meses FECHADOS) ou falha ao carregar. Sem ele, a
 *             diferença vs mês anterior simplesmente não aparece.
 *  - evolucao {ReactNode} bloco "EVOLUÇÃO" (mini gráfico — EvolucaoMini), à esquerda (~55%).
 *  - meta     {ReactNode} bloco "META" (MetaDestaque), à direita (~45%).
 *
 * Hierarquia (de cima para baixo):
 *  1. rótulo "SALDO FINAL" e o valor bem grande (64px no desktop) em mono, verde se ≥ 0 e vermelho se < 0;
 *  2. status: "▲ Superávit" / "▼ Déficit" + diferença vs mês anterior em mono + "em relação a <mês>";
 *  3. FRASE de destaque (20px, semibold): "Você guardou X% da receita" (X verde), "Você gastou X% acima
 *     da receita" (X vermelho) ou "Sem receitas lançadas neste mês" (conta em lib/resumo.js → fraseDoSaldo);
 *  4. barra de 14px: vermelho = despesas, verde = o que sobrou; legenda "Despesas R$ x · y%" à esquerda e
 *     "Sobrou R$ z" (ou "Faltou") à direita. Sem lançamentos, um aviso simples no lugar da barra;
 *  5. separador fino e, embaixo, EVOLUÇÃO | META lado a lado (empilham no celular).
 *
 * A barra "enche" ao carregar (e ao trocar de mês) com uma transição CSS suave que respeita
 * `prefers-reduced-motion` (ver `.barra-anima` em index.css).
 * Só reaproveita os dados que a API já devolve; os cálculos estão em lib/resumo.js.
 */
import { useEntrada } from '../hooks/useEntrada.js';
import { brlComSinal } from '../lib/format.js';
import { nomeDoMes } from '../lib/mes.js';
import { comprometimento, fraseDoSaldo, variacao } from '../lib/resumo.js';
import Money from './Money.jsx';

export default function ResumoSaldoCard({ mes, resumo, anterior, evolucao, meta }) {
  const pronto = useEntrada(mes); // enche a barra depois do 1º frame
  const superavit = resumo.saldo >= 0;
  const comp = comprometimento(resumo.totalReceitas, resumo.totalDespesas);
  const frase = fraseDoSaldo(resumo.totalReceitas, resumo.totalDespesas);
  // Sem comparação quando não há mês anterior — e também quando os dois meses estão zerados
  // ("Igual a outubro" num mês sem nenhum lançamento seria só ruído).
  const varSaldo =
    anterior && !(resumo.saldo === 0 && anterior.saldo === 0) ? variacao(resumo.saldo, anterior.saldo) : null;
  const nomeAnterior = nomeDoMes(mes, -1);

  return (
    <section className="h-full rounded border border-border bg-surface p-5 sm:p-6 lg:p-7" aria-label="Saldo do mês">
      <p className="text-xs uppercase tracking-wide text-muted">Saldo final</p>
      {/* Número grande: 36px no celular → 48px (`sm`) → 64px (`lg`), sem estourar telas estreitas. */}
      {/* `animado`: conta de 0 (ou do saldo anterior) até o valor em ~600ms; leitor de tela lê o valor final. */}
      <Money value={resumo.saldo} tone="auto" className="mt-1 block text-[2.25rem] font-medium leading-tight sm:text-5xl lg:text-[64px]" animado />

      {/* Status + diferença vs mês anterior (só com mês anterior fechado). */}
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className={`text-sm font-medium ${superavit ? 'text-positive' : 'text-negative'}`}>
          {superavit ? '▲ Superávit' : '▼ Déficit'}
        </span>
        {varSaldo && (
          <span className="text-xs text-muted">
            {varSaldo.delta === 0 ? (
              <>Igual a {nomeAnterior}</>
            ) : (
              <>
                <span className={`num ${varSaldo.delta > 0 ? 'text-positive' : 'text-negative'}`}>
                  {brlComSinal(varSaldo.delta)}
                </span>{' '}
                em relação a {nomeAnterior}
              </>
            )}
          </span>
        )}
      </div>

      {/* Frase de destaque. */}
      <p className="mt-5 text-xl font-semibold leading-snug">
        {frase.tipo === 'sem-receita' ? (
          'Sem receitas lançadas neste mês'
        ) : frase.tipo === 'acima' ? (
          <>
            Você gastou <span className="num text-negative">{frase.pct}%</span> acima da receita
          </>
        ) : (
          <>
            Você guardou <span className={`num ${frase.pct > 0 ? 'text-positive' : ''}`}>{frase.pct}%</span> da receita
          </>
        )}
      </p>

      {/* Barra: despesas (vermelho) + o que sobrou (verde). */}
      <div className="mt-3">
        {comp.situacao === 'vazio' ? (
          <p className="text-sm text-muted">Sem lançamentos neste mês.</p>
        ) : (
          <>
            <div
              role="img"
              aria-label={
                comp.situacao === 'sem-receita'
                  ? 'Barra: despesas sem receita'
                  : `Barra: despesas são ${Math.round(comp.percentual)}% da receita`
              }
              className="flex h-3.5 w-full overflow-hidden rounded-full bg-border"
            >
              <div className="barra-anima h-full bg-negative" style={{ width: pronto ? `${comp.parteDespesas}%` : '0%' }} />
              <div className="barra-anima h-full bg-positive" style={{ width: pronto ? `${comp.parteSobra}%` : '0%' }} />
            </div>

            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <i aria-hidden="true" className="inline-block h-2 w-2 rounded-full bg-negative" />
                Despesas <Money value={resumo.totalDespesas} className="text-fg" />
                {comp.situacao === 'normal' && <span className="num">· {Math.round(comp.percentual)}%</span>}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <i aria-hidden="true" className={`inline-block h-2 w-2 rounded-full ${comp.sobra >= 0 ? 'bg-positive' : 'bg-negative'}`} />
                {comp.sobra >= 0 ? 'Sobrou' : 'Faltou'} <Money value={Math.abs(comp.sobra)} className="text-fg" />
              </span>
            </div>
          </>
        )}
      </div>

      {/* Separador fino + EVOLUÇÃO (~55%) | META (~45%). No celular, empilham. */}
      <div className="mt-6 grid gap-6 border-t border-border pt-5 sm:grid-cols-[minmax(0,55fr)_minmax(0,45fr)]">
        {evolucao}
        {meta}
      </div>
    </section>
  );
}
