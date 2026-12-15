/**
 * MetaItem — UM CARD da lista de metas (um por meta, em coluna), no esqueleto comum das páginas:
 *   [☐ título ............................ R$ saldo / R$ alvo] [✎ ✕ no hover]
 *   Acompanhando: [caixinha ou Total guardado] trocar ▾
 *   ████████████░░░░░░░░  (barra verde)
 *   N%                                     previsão: Mar 2027
 * Editar/excluir são as <AcoesLinha> compartilhadas (components/PaginaLancamentos.jsx): escondidas até o
 * HOVER do card em telas com mouse, sempre visíveis no toque. O checkbox (concluir à mão) continua.
 *
 * Props:
 *  - meta       {{ _id, titulo, concluida, valorAlvo: number|null, caixinhaId: string|null,
 *                  acompanhamento: { caixinha: { _id, nome } | null, saldoAtual, progresso, previsao } }}
 *                  `acompanhamento` vem PRONTO do servidor (services/metas.js): o que a meta acompanha
 *                  (uma caixinha ou o total guardado), o saldo, o progresso (0–1) e a previsão.
 *  - caixinhas  {Array<{ _id, nome }>}  caixinhas do usuário (para o seletor "trocar ▾" e a edição).
 *  - cores      {Map<string, string>}  cor de cada caixinha (a mesma da aba Porquinho).
 *  - onTrocarCaixinha {(meta, caixinhaId: string) => Promise<void>}  "trocar ▾": '' = total guardado.
 *  - onAlternar {(meta) => void}  marcar/desmarcar o checkbox.
 *  - onExcluir  {(meta) => void}  clicar na lixeira.
 *  - onSalvarEdicao {(meta, { titulo: string, valorAlvo: number|null, caixinhaId: string }) => Promise<void>}
 *      Salva a edição inline. Deve lançar Error com mensagem se falhar (a mensagem
 *      aparece dentro do item).
 *
 * Responsabilidades:
 *  - checkbox GRANDE: o <label> inteiro (caixa + texto) é a área clicável, com
 *    56px de altura. Marcada → caixa verde (`positive`) com "✓" e texto riscado
 *    em `muted` (--color-muted); pendente → só contorno e texto normal;
 *  - acessibilidade: <input type="checkbox"> real oculto só visualmente (`sr-only`);
 *  - META COM VALOR: abaixo do título, "Acompanhando:" + pílula (bolinha + nome da caixinha, ou "Total
 *    guardado (todas as caixinhas)") + link dourado "trocar ▾" (troca SÓ esse campo, ali mesmo); depois a
 *    barra de progresso verde; "R$ saldo / R$ alvo" fica na linha do título, à direita; embaixo, a
 *    porcentagem e a previsão curta ("previsão: Mar 2027", "~" quando aproximada — lib/previsao.js).
 *    Metas sem valor continuam sendo um checklist simples (sem barra);
 *  - EDIÇÃO inline (lápis): título, valor e o que a meta acompanha (Total guardado | Caixinha
 *    específica), com Salvar/Cancelar. Valor vazio = meta sem valor;
 *  - botões de 44x44 fora do <label>, para não marcar a meta sem querer.
 *
 * Sem estado de negócio — a página cuida da atualização otimista e da API.
 * Valores monetários em <Money> (mono + tabular-nums).
 */
import { useState } from 'react';
import Money from './Money.jsx';
import CategoriaPonto from './CategoriaPonto.jsx';
import SeletorAcompanhamento from './SeletorAcompanhamento.jsx';
import { textoPrevisaoCurto } from '../lib/previsao.js';
import { AcoesLinha, CAMPO_EDICAO } from './PaginaLancamentos.jsx';

const CAMPO = CAMPO_EDICAO; // o mesmo campo da edição em Despesas/Receitas/Porquinho

/** Pílula do que a meta acompanha: bolinha + nome da caixinha, ou "Total guardado (todas as caixinhas)". */
function PilulaAcompanhamento({ caixinha, cor }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-bg px-2 py-0.5 text-xs text-fg">
      {caixinha ? <CategoriaPonto cor={cor} /> : null}
      {caixinha ? caixinha.nome : 'Total guardado (todas as caixinhas)'}
    </span>
  );
}

export default function MetaItem({ meta, caixinhas = [], cores = new Map(), onAlternar, onExcluir, onSalvarEdicao, onTrocarCaixinha }) {
  const [editando, setEditando] = useState(false);
  const [titulo, setTitulo] = useState('');
  const [valor, setValor] = useState('');
  const [vinculo, setVinculo] = useState(''); // caixinha escolhida na edição ('' = total guardado)
  const [trocando, setTrocando] = useState(false); // "trocar ▾" aberto (só o campo do acompanhamento)
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  const acomp = meta.acompanhamento ?? { caixinha: null, saldoAtual: 0, progresso: 0, previsao: null };
  const temValor = meta.valorAlvo != null && meta.valorAlvo > 0;
  const fracao = acomp.progresso ?? 0; // calculado no servidor (0–1)
  const previsao = textoPrevisaoCurto(acomp.previsao);
  // floor: 99,6% aparece como 99%, só mostra 100% quando o alvo foi realmente atingido.
  const porcentagem = Math.floor(fracao * 100);

  function iniciarEdicao() {
    setTitulo(meta.titulo);
    setValor(temValor ? String(meta.valorAlvo) : '');
    setVinculo(meta.caixinhaId ? String(meta.caixinhaId) : '');
    setErro('');
    setEditando(true);
  }

  async function salvar(e) {
    e.preventDefault();
    const tituloLimpo = titulo.trim();
    if (!tituloLimpo) {
      setErro('Escreva o título da meta.');
      return;
    }
    let valorAlvo = null; // vazio = meta sem valor (checklist comum)
    if (valor.trim() !== '') {
      valorAlvo = Number(valor);
      if (Number.isNaN(valorAlvo) || valorAlvo <= 0) {
        setErro('O valor deve ser maior que zero (ou deixe em branco).');
        return;
      }
    }
    setErro('');
    setSalvando(true);
    try {
      await onSalvarEdicao(meta, { titulo: tituloLimpo, valorAlvo, caixinhaId: vinculo });
      setEditando(false);
    } catch (err) {
      setErro(err.response?.data?.message || err.message || 'Não foi possível salvar.');
    } finally {
      setSalvando(false);
    }
  }

  // ---------- Modo edição ----------
  if (editando) {
    return (
      <li className="rounded border border-accent bg-surface p-3">
        <form onSubmit={salvar} className="space-y-3">
          <label className="block text-xs uppercase tracking-wide text-muted">
            Título
            <input value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={200} className={`${CAMPO} mt-1 normal-case`} />
          </label>
          <label className="block text-xs uppercase tracking-wide text-muted">
            Valor (R$) — opcional
            <input
              type="number"
              step="0.01"
              min="0"
              inputMode="decimal"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              placeholder="Ex.: 5000"
              className={`${CAMPO} num mt-1 normal-case`}
            />
          </label>
          {/* O que a meta acompanha: total guardado ou uma caixinha. */}
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-wide text-muted">Acompanha</p>
            <SeletorAcompanhamento valor={vinculo} onChange={setVinculo} caixinhas={caixinhas} cores={cores} />
          </div>
          {erro && (
            <p role="alert" className="text-sm text-negative">
              {erro}
            </p>
          )}
          <div className="flex gap-2">
            <button disabled={salvando} className="min-h-[44px] flex-1 rounded bg-accent px-3 text-sm font-medium text-bg hover:opacity-90 disabled:opacity-60">
              {salvando ? 'Salvando…' : 'Salvar'}
            </button>
            <button type="button" onClick={() => setEditando(false)} className="min-h-[44px] flex-1 rounded border border-border px-3 text-sm text-muted hover:text-fg">
              Cancelar
            </button>
          </div>
        </form>
      </li>
    );
  }

  // ---------- Modo normal ----------
  return (
    <li className="group rounded border border-border bg-surface pr-1 transition-colors hover:border-[color-mix(in_srgb,var(--color-fg)_14%,var(--color-border))]">
      <div className="flex items-center gap-1">
        {/* Área de toque principal: caixa + título. */}
        <label className="flex min-h-[56px] min-w-0 flex-1 cursor-pointer items-center gap-3 pl-3">
          <input type="checkbox" checked={meta.concluida} onChange={() => onAlternar(meta)} className="peer sr-only" />

          {/* Caixa visual (28px). `peer-focus-visible` mostra o foco do teclado. */}
          <span
            aria-hidden="true"
            className={[
              'flex h-7 w-7 shrink-0 items-center justify-center rounded border-2 transition-colors',
              'peer-focus-visible:ring-2 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-surface',
              meta.concluida ? 'border-positive bg-positive' : 'border-muted',
            ].join(' ')}
          >
            {meta.concluida && (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" className="check-entra text-bg">
                <path d="M20 6 9 17l-5-5" />
              </svg>
            )}
          </span>

          <span className={['min-w-0 flex-1 break-words py-2 text-base', meta.concluida ? 'text-muted line-through' : 'text-fg'].join(' ')}>
            {meta.titulo}
          </span>
        </label>

        {/* "R$ saldo / R$ alvo" à direita do nome — o saldo do que a meta acompanha (caixinha ou total).
            No celular não cabe ao lado do nome: desce para logo acima da barra (ver abaixo). */}
        {temValor && (
          <span className="hidden shrink-0 text-right text-sm text-muted sm:inline">
            <Money value={acomp.saldoAtual} className="text-fg" /> / <Money value={meta.valorAlvo} />
          </span>
        )}

        {/* Editar / excluir: no hover do card (sempre visíveis no toque). */}
        <AcoesLinha nome={`meta: ${meta.titulo}`} onEditar={iniciarEdicao} onExcluir={() => onExcluir(meta)} />
      </div>

      {/* Meta com valor: "Acompanhando:" + pílula + "trocar ▾", barra, "R$ saldo / R$ alvo", % e previsão. */}
      {temValor && (
        <div className="pb-3 pl-3 pr-2">
          <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
            <span>Acompanhando:</span>
            <PilulaAcompanhamento caixinha={acomp.caixinha} cor={acomp.caixinha ? cores.get(String(acomp.caixinha._id)) : undefined} />
            <button
              type="button"
              aria-expanded={trocando}
              onClick={() => {
                setVinculo(meta.caixinhaId ? String(meta.caixinhaId) : '');
                setErro('');
                setTrocando((t) => !t);
              }}
              className="min-h-[32px] font-medium text-accent hover:opacity-80"
            >
              trocar ▾
            </button>
          </div>

          {/* "trocar ▾": edita SÓ o que a meta acompanha, ali mesmo. */}
          {trocando && (
            <div className="mb-3 space-y-2 rounded border border-border bg-bg p-2.5">
              <SeletorAcompanhamento valor={vinculo} onChange={setVinculo} caixinhas={caixinhas} cores={cores} />
              {erro && <p className="text-xs text-negative">{erro}</p>}
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={salvando}
                  onClick={async () => {
                    setSalvando(true);
                    setErro('');
                    try {
                      await onTrocarCaixinha(meta, vinculo);
                      setTrocando(false);
                    } catch (err) {
                      setErro(err.response?.data?.message || 'Não foi possível trocar.');
                    } finally {
                      setSalvando(false);
                    }
                  }}
                  className="min-h-[40px] rounded bg-accent px-4 text-sm font-medium text-bg hover:opacity-90 disabled:opacity-60"
                >
                  {salvando ? 'Salvando…' : 'Salvar'}
                </button>
                <button type="button" onClick={() => setTrocando(false)} className="min-h-[40px] rounded border border-border px-4 text-sm text-muted hover:text-fg">
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {/* Celular: "R$ saldo / R$ alvo" aqui, já que não cabe na linha do nome. */}
          <p className="mb-1.5 text-sm text-muted sm:hidden">
            <Money value={acomp.saldoAtual} className="text-fg" /> / <Money value={meta.valorAlvo} />
          </p>
          <div
            role="progressbar"
            aria-label={`Progresso da meta ${meta.titulo}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={porcentagem}
            className="h-2 w-full overflow-hidden rounded-full bg-border"
          >
            <div className="barra-cresce h-full rounded-full bg-positive transition-[width] duration-lenta" style={{ width: `${fracao * 100}%` }} />
          </div>
          {/* "N%" à esquerda e a previsão (só metas com valor pendentes) à direita. */}
          <div className="mt-1.5 flex items-baseline justify-between gap-3 text-xs text-muted">
            <span className="num text-sm text-fg">{porcentagem}%</span>
            {previsao && <span>{previsao}</span>}
          </div>
        </div>
      )}
    </li>
  );
}
