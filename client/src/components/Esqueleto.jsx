/**
 * Esqueleto — forma cinza que ocupa o lugar de um conteúdo ainda carregando (skeleton), com o brilho
 * suave que passa (classe `.esqueleto` em index.css; sem brilho com reduced-motion).
 * Use as MESMAS medidas do componente real (via `className`: h-*, w-*, rounded-*) para a tela não
 * "pular" quando os dados chegam. Decorativo: `aria-hidden` (quem usa põe um texto "Carregando…"
 * para leitores de tela — ver <CarregandoSr>).
 *
 * Props: className {string} medidas/forma · style {object} (ex.: altura exata do gráfico).
 */
export default function Esqueleto({ className = '', style }) {
  return <span aria-hidden="true" className={`esqueleto block ${className}`} style={style} />;
}

/** Texto só para leitores de tela enquanto os skeletons estão na tela. */
export function CarregandoSr({ texto = 'Carregando…' }) {
  return (
    <span role="status" className="sr-only">
      {texto}
    </span>
  );
}

/**
 * Linhas de lista em esqueleto — mesma altura das linhas reais (CLASSE_LINHA, ~48px): bolinha, nome e
 * valor à direita. Usado nas listas de Despesas, Receitas e Porquinho enquanto carregam.
 * @param {{ n?: number }} props  quantas linhas (padrão 5)
 */
export function LinhasEsqueleto({ n = 5 }) {
  const larguras = ['w-40', 'w-28', 'w-48', 'w-32', 'w-36', 'w-24'];
  return (
    <div className="divide-y divide-border">
      <CarregandoSr />
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="flex min-h-[48px] items-center gap-3 px-2 sm:px-3">
          <Esqueleto className="h-2.5 w-2.5 shrink-0 rounded-full" />
          <Esqueleto className={`h-3.5 ${larguras[i % larguras.length]}`} />
          <Esqueleto className="ml-auto h-3.5 w-20" />
        </div>
      ))}
    </div>
  );
}

/**
 * Card do painel lateral em esqueleto ("PAGAMENTO DO MÊS", "TOTAL GUARDADO", "RESUMO"…): rótulo, valor
 * grande, barra fina e uma linha de legenda — as mesmas medidas dos cards reais (p-5, valor de 2rem).
 */
export function PainelEsqueleto({ rotulo }) {
  return (
    <section className="rounded border border-border bg-surface p-5" aria-label={rotulo} aria-busy="true">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted">{rotulo}</p>
      <Esqueleto className="mt-2 h-7 w-40" />
      <Esqueleto className="mt-4 h-2 w-full rounded-full" />
      <div className="mt-3 flex justify-between">
        <Esqueleto className="h-3 w-24" />
        <Esqueleto className="h-3 w-20" />
      </div>
    </section>
  );
}
