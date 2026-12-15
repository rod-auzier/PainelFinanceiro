/**
 * ResumoTotalCard — card menor com o TOTAL de receitas ou de despesas do mês, um ícone
 * discreto e a comparação com o mês anterior.
 *
 * Props:
 *  - tipo     {'receita' | 'despesa'}  define título, ícone e cor do valor
 *             (receita = verde, seta de entrada; despesa = vermelho, seta de saída).
 *  - valor    {number}                 total do mês exibido.
 *  - anterior {number | null}          total do mesmo tipo no mês anterior, ou `null` quando não
 *             há comparação: outubro/2026 (sem mês anterior), mês em andamento/futuro (a tela só
 *             compara meses FECHADOS) ou falha ao carregar. Sem comparação, o card não mostra
 *             linha alguma e o conteúdo fica centralizado na vertical (sem espaço sobrando).
 *  - nomeAnterior {string}             nome do mês anterior, ex.: "outubro" (para "vs outubro").
 *  - pagamento {{ pago: number, faltaPagar: number } | undefined}  só no card de DESPESAS:
 *             quanto já foi pago e quanto falta pagar (despesas marcadas como pagas). Mostra duas
 *             linhas discretas ("Pago" e "Falta pagar", esta na cor de destaque) e uma barrinha
 *             fina com a fração já paga. Informativo: o total e o saldo contam TODAS as despesas.
 *             Sem despesas no mês, não aparece.
 *  - nota     {string | undefined}     texto pequeno logo abaixo do valor (ex.: "inclui R$ 170,00 de
 *             outras compras no cartão"). Sem nota, nada aparece.
 *
 * Comparação ("▲ 12% vs outubro"): só aparece quando dá para calcular (o mês anterior existe e
 * não foi zero). A COR diz se foi bom ou ruim: para receita, subir é bom (verde) e cair é ruim
 * (vermelho); para despesa é o contrário. Valores em fonte mono tabular.
 */
import { variacao } from '../lib/resumo.js';
import Money from './Money.jsx';

// Ícones de 14px: entrada (receita) e saída (despesa). Decorativos.
const Seta = ({ d }) => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
const ICONE_ENTRADA = 'M17 7 7 17M17 17H7V7'; // seta ↙ (dinheiro entrando)
const ICONE_SAIDA = 'M7 17 17 7M7 7h10v10'; // seta ↗ (dinheiro saindo)

export default function ResumoTotalCard({ tipo, valor, anterior, nomeAnterior, pagamento, nota }) {
  const receita = tipo === 'receita';
  const v = anterior == null ? null : variacao(valor, anterior);
  const temPercentual = v && v.percentual !== null;

  // Bom ou ruim? Receita: subir é bom. Despesa: subir é ruim.
  const subiu = v && v.delta > 0;
  const bom = v && (receita ? subiu : !subiu);

  let textoPct = '';
  if (temPercentual) {
    const abs = Math.abs(v.percentual);
    textoPct = abs > 0 && abs < 1 ? '<1%' : `${Math.round(abs)}%`;
  }

  return (
    <section className="flex flex-col justify-center rounded border border-border bg-surface p-4" aria-label={receita ? 'Total de receitas' : 'Total de despesas'}>
      <div className="flex items-center gap-2">
        <span
          className={`flex h-6 w-6 items-center justify-center rounded-full bg-bg ${receita ? 'text-positive' : 'text-negative'}`}
        >
          <Seta d={receita ? ICONE_ENTRADA : ICONE_SAIDA} />
        </span>
        <p className="text-[11px] uppercase tracking-wide text-muted">
          {receita ? 'Total de receitas' : 'Total de despesas'}
        </p>
      </div>

      {/* Conta de 0 (ou do mês anterior) até o valor ao carregar/trocar de mês — <Money animado>. */}
      <Money value={valor} tone={receita ? 'positive' : 'negative'} className="mt-2 block text-xl" animado />
      {nota && <p className="mt-0.5 text-xs text-muted">{nota}</p>}

      {/* Comparação com o mês anterior (quando houver). */}
      {temPercentual && (
        <p className="mt-1 text-xs text-muted">
          {v.delta === 0 ? (
            <>Igual a {nomeAnterior}</>
          ) : (
            <>
              <span className={`num font-medium ${bom ? 'text-positive' : 'text-negative'}`}>
                {subiu ? '▲' : '▼'} {textoPct}
              </span>{' '}
              vs {nomeAnterior}
            </>
          )}
        </p>
      )}

      {/* Pagamentos (só despesas): "Pago", "Falta pagar" e barra fina do que já foi pago. */}
      {pagamento && valor > 0 && (
        <div className="mt-3 border-t border-border pt-3">
          <div className="flex items-baseline justify-between gap-3 text-xs text-muted">
            <span>Pago</span>
            <Money value={pagamento.pago} className="text-fg" animado alinhar="direita" />
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-3 text-xs text-muted">
            <span>Falta pagar</span>
            <Money value={pagamento.faltaPagar} className="text-accent" animado alinhar="direita" />
          </div>
          <div
            role="progressbar"
            aria-label="Despesas já pagas"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(Math.min(pagamento.pago / valor, 1) * 100)}
            className="mt-2 h-1 w-full overflow-hidden rounded-full bg-border"
          >
            <div
              className="barra-cresce h-full rounded-full bg-positive transition-[width] duration-lenta"
              style={{ width: `${Math.max(0, Math.min(pagamento.pago / valor, 1)) * 100}%` }}
            />
          </div>
        </div>
      )}
    </section>
  );
}
