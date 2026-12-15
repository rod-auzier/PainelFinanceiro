/**
 * MetaDestaque — bloco "META" dentro do card "Saldo final" do Resumo: a PRÓXIMA meta a concluir.
 *
 * Props:
 *  - destaque {null | { estado: 'nenhuma' } | { estado: 'todas' } | { estado: 'meta', meta }}
 *             resultado de `metaEmDestaque` (lib/resumo.js) sobre GET /api/metas; `null` = carregando.
 *  - erro     {string}  mensagem se as metas não puderam ser carregadas.
 *
 * Qual meta: a primeira pendente com valor alvo ainda não atingido, na MESMA ordem da aba Metas
 * (do menor para o maior valor). Os números vêm PRONTOS do servidor (`acompanhamento`: saldo da
 * caixinha ligada ou do total guardado, progresso 0–1 e previsão) — exatamente o que a aba Metas mostra.
 *
 * Mostra: "META · nome", "R$ saldo / R$ alvo", barra verde de 10px, "N%" (arredondado para baixo, como
 * na aba Metas: só vira 100% quando atinge) e "previsão: Mar 2027" ("~" quando a meta é ligada a uma
 * caixinha — previsão aproximada). O bloco inteiro é um link para a aba Metas.
 * Sem metas: "Nenhuma meta ainda" + "Criar meta". Todas atingidas: "Todas as metas atingidas".
 */
import { Link } from 'react-router-dom';
import Money from './Money.jsx';
import Esqueleto, { CarregandoSr } from './Esqueleto.jsx';
import { textoPrevisaoCurto } from '../lib/previsao.js'; // mesmo texto do rodapé de cada meta na aba Metas

export default function MetaDestaque({ destaque, erro }) {
  const rotulo = <p className="text-xs uppercase tracking-wide text-muted">Meta</p>;

  if (erro) {
    return (
      <div>
        {rotulo}
        <p className="mt-2 text-sm text-muted">{erro}</p>
      </div>
    );
  }
  if (!destaque) {
    return (
      <div>
        {rotulo}
        {/* Esqueleto: valor, barra de 10px e a linha de % / previsão. */}
        <CarregandoSr texto="Carregando a meta…" />
        <Esqueleto className="mt-2 h-4 w-48" />
        <Esqueleto className="mt-2 h-2.5 w-full rounded-full" />
        <div className="mt-1.5 flex justify-between">
          <Esqueleto className="h-3 w-10" />
          <Esqueleto className="h-3 w-24" />
        </div>
      </div>
    );
  }
  if (destaque.estado === 'nenhuma') {
    return (
      <div>
        {rotulo}
        <p className="mt-2 text-sm">Nenhuma meta ainda</p>
        <Link to="/metas" className="mt-1 inline-block text-sm text-accent hover:underline">
          Criar meta
        </Link>
      </div>
    );
  }
  if (destaque.estado === 'todas') {
    return (
      <Link to="/metas" className="block rounded outline-none focus-visible:ring-2">
        {rotulo}
        <p className="mt-2 text-sm">
          <span className="text-positive">✓</span> Todas as metas atingidas
        </p>
      </Link>
    );
  }

  const { meta } = destaque;
  const acomp = meta.acompanhamento ?? { saldoAtual: 0, progresso: 0, previsao: null };
  const fracao = Math.max(0, Math.min(acomp.progresso ?? 0, 1));
  const porcentagem = Math.floor(fracao * 100); // como na aba Metas (MetaItem)
  const previsao = textoPrevisaoCurto(acomp.previsao);

  return (
    <Link
      to="/metas"
      className="group block rounded outline-none focus-visible:ring-2"
      aria-label={`Meta ${meta.titulo}: ${porcentagem}% — abrir a aba Metas`}
    >
      <p className="truncate text-xs uppercase tracking-wide text-muted">
        Meta · <span className="normal-case text-fg group-hover:text-accent">{meta.titulo}</span>
      </p>
      <p className="mt-2 text-sm text-muted">
        <Money value={acomp.saldoAtual} className="text-fg" /> / <Money value={meta.valorAlvo} />
      </p>
      <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-border" aria-hidden="true">
        <div className="barra-cresce h-full rounded-full bg-positive" style={{ width: `${fracao * 100}%` }} />
      </div>
      <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-3 text-xs text-muted">
        <span className="num text-fg">{porcentagem}%</span>
        {previsao && <span>{previsao}</span>}
      </div>
    </Link>
  );
}
