/**
 * MetasResumoCard — o PAINEL LATERAL (340px) da aba METAS: "RESUMO".
 *
 * Props:
 *  - guardado {{ total, mediaMensal, mesesFechados } | null}  vem junto de GET /api/metas (null = sem
 *             total calculado: o bloco do total não aparece).
 *  - metas    {Array}  as metas da tela (com `acompanhamento` do servidor).
 *  - concluidas {number}  quantas estão marcadas como concluídas (para "X de Y concluídas").
 *
 * De cima para baixo (só dados que já existem — nenhum campo novo):
 *  1. "Total guardado" com o valor grande (= soma das caixinhas, calculado no servidor) e o link
 *     "Ver Porquinho →";
 *  2. "Média guardada por mês (base: N meses)" — só com ao menos 1 mês fechado (base da previsão);
 *  3. "Próxima meta a concluir": a pendente com valor ainda não atingido e MENOR valorAlvo (a mesma
 *     escolha do bloco "Meta" do Resumo — lib/resumo.js → metaEmDestaque, sobre a ordem de
 *     lib/metas.js), com nome, % e barra. Sem nenhuma: "Todas as metas atingidas";
 *  4. "X de Y concluídas".
 */
import { Link } from 'react-router-dom';
import { ordenarMetas } from '../lib/metas.js';
import { metaEmDestaque } from '../lib/resumo.js';
import Money from './Money.jsx';

export default function MetasResumoCard({ guardado, metas, concluidas }) {
  const destaque = metaEmDestaque(metas, ordenarMetas);
  const proxima = destaque.estado === 'meta' ? destaque.meta : null;
  const fracao = proxima ? Math.max(0, Math.min(proxima.acompanhamento?.progresso ?? 0, 1)) : 0;
  const porcentagem = Math.floor(fracao * 100); // como em cada meta: só vira 100% quando atinge

  return (
    <section className="rounded border border-border bg-surface p-4 sm:p-5" aria-label="Resumo das metas">
      <p className="text-xs uppercase tracking-wide text-muted">Resumo</p>

      {/* 1. Total guardado (ponto de partida do progresso das metas). */}
      {guardado && (
        <div className="mt-3">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-sm text-muted">Total guardado</p>
            <Link to="/porquinho" className="text-xs font-medium text-accent hover:opacity-80">
              Ver Porquinho →
            </Link>
          </div>
          <Money value={guardado.total} tone="auto" className="mt-1 block text-[2rem] font-semibold leading-tight" />

          {/* 2. Média: só existe com ao menos 1 mês fechado. */}
          {guardado.mediaMensal != null && guardado.mesesFechados > 0 && (
            <div className="mt-2 flex items-baseline justify-between gap-3 text-sm text-muted">
              <span>
                Média guardada por mês{' '}
                <span className="text-xs">
                  (base: {guardado.mesesFechados} {guardado.mesesFechados === 1 ? 'mês' : 'meses'})
                </span>
              </span>
              <Money value={guardado.mediaMensal} tone="auto" />
            </div>
          )}
        </div>
      )}

      {/* 3. Próxima meta a concluir. */}
      {metas.length > 0 && (
        <div className="mt-4 border-t border-border pt-3">
          <p className="text-sm text-muted">Próxima meta a concluir</p>
          {proxima ? (
            <>
              <div className="mt-1 flex items-baseline justify-between gap-3">
                <p className="min-w-0 break-words text-sm font-medium">{proxima.titulo}</p>
                <span className="num shrink-0 text-sm">{porcentagem}%</span>
              </div>
              <div
                role="progressbar"
                aria-label={`Progresso da meta ${proxima.titulo}`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={porcentagem}
                className="mt-2 h-2 w-full overflow-hidden rounded-full bg-border"
              >
                <div className="barra-cresce h-full rounded-full bg-positive transition-[width] duration-lenta" style={{ width: `${fracao * 100}%` }} />
              </div>
            </>
          ) : (
            <p className="mt-1 text-sm">
              <span className="text-positive">✓</span> Todas as metas atingidas
            </p>
          )}

          {/* 4. Contador. */}
          <p className="mt-3 text-xs text-muted" aria-live="polite">
            <span className="num text-fg">{concluidas}</span> de <span className="num text-fg">{metas.length}</span> concluídas
          </p>
        </div>
      )}
    </section>
  );
}
