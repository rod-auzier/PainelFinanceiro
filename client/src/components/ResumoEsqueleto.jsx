/**
 * ResumoEsqueleto — a tela de Resumo em ESQUELETO enquanto os totais do mês carregam: as mesmas grades
 * e (aproximadamente) as mesmas alturas dos cards reais — Saldo final (com Evolução | Meta), Receitas,
 * Despesas, Categorias e Maiores despesas — para a página não "pular" quando os dados chegam.
 * Brilho suave (shimmer) desligado com reduced-motion (ver `.esqueleto` em index.css).
 */
import Esqueleto, { CarregandoSr } from './Esqueleto.jsx';

const CARD = 'rounded border border-border bg-surface';

export default function ResumoEsqueleto() {
  return (
    <div className="space-y-6" aria-busy="true">
      <CarregandoSr texto="Carregando o resumo…" />

      {/* Linha 1: Saldo final + coluna de 440px (mesma grade de Resumo.jsx). */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_440px]">
        <section className={`${CARD} p-5 sm:p-6 lg:p-7`}>
          <Esqueleto className="h-3 w-24" />
          <Esqueleto className="mt-2 h-11 w-64 sm:h-12 lg:h-16 lg:w-96" />
          <Esqueleto className="mt-3 h-4 w-56" />
          <Esqueleto className="mt-5 h-6 w-72" />
          <Esqueleto className="mt-3 h-3.5 w-full rounded-full" />
          <div className="mt-2 flex justify-between">
            <Esqueleto className="h-3 w-40" />
            <Esqueleto className="h-3 w-28" />
          </div>
          <div className="mt-6 grid gap-6 border-t border-border pt-5 sm:grid-cols-[minmax(0,55fr)_minmax(0,45fr)]">
            <div>
              <Esqueleto className="mb-2 h-4 w-40" />
              <Esqueleto className="h-[150px] w-full" />
            </div>
            <div>
              <Esqueleto className="h-3 w-40" />
              <Esqueleto className="mt-3 h-4 w-48" />
              <Esqueleto className="mt-2 h-2.5 w-full rounded-full" />
            </div>
          </div>
        </section>

        <div className="grid gap-5">
          {[0, 1].map((i) => (
            <section key={i} className={`${CARD} flex flex-col justify-center p-4`}>
              <Esqueleto className="h-3 w-36" />
              <Esqueleto className="mt-3 h-6 w-40" />
              <Esqueleto className="mt-2 h-3 w-28" />
            </section>
          ))}
        </div>
      </div>

      {/* Linha 2: Categorias (rosca + lista) | Maiores despesas. */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <section className={`${CARD} p-4 sm:p-5`}>
          <Esqueleto className="mb-4 h-4 w-44" />
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-5">
            <Esqueleto className="h-[148px] w-[148px] rounded-full" />
            <div className="min-w-[210px] flex-1 space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <Esqueleto key={i} className="h-8 w-full" />
              ))}
            </div>
          </div>
        </section>
        <section className={`${CARD} p-4 sm:p-5`}>
          <Esqueleto className="mb-4 h-4 w-48" />
          <div className="space-y-5">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <Esqueleto className="h-3 w-3" />
                <Esqueleto className="h-8 flex-1" />
                <Esqueleto className="h-4 w-20" />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
