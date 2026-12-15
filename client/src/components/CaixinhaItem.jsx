/**
 * CaixinhaItem — uma LINHA do card de lista da aba Porquinho (mesmo esqueleto de Despesas/Receitas):
 * bolinha de cor + nome à esquerda, valor em mono à direita e os botões EDITAR (lápis) e EXCLUIR (✕)
 * — <AcoesLinha>, que só aparecem no HOVER da linha (sempre visíveis em telas de toque).
 * Usa as classes compartilhadas de components/PaginaLancamentos.jsx: CLASSE_LINHA (grade + hover),
 * CLASSE_EDICAO e CAMPO_EDICAO (linha em modo edição).
 *
 * Props:
 *  - caixinha  {{ _id, nome, valor }}
 *  - cor       {string}  cor da caixinha (a mesma da barra empilhada).
 *  - onSalvar  {(caixinha, { nome, valor }) => Promise<void>}  edição (a tela faz a atualização
 *              otimista e lança Error se a API falhar — a mensagem aparece aqui).
 *  - onExcluir {(caixinha) => void}  chamado depois da confirmação.
 *  - pendente  {boolean} caixinha recém-adicionada que a API ainda não confirmou (id provisório):
 *              sem editar/excluir até chegar o id real.
 *
 * Estados internos:
 *  - edição: nome e valor viram inputs (Salvar / Cancelar; Enter salva, Esc cancela), sem
 *    recarregar a tela;
 *  - confirmação de exclusão na própria linha ("Excluir 'X'? R$ Y sai do total guardado."), com o aviso
 *    "N metas acompanham esta caixinha e voltarão a usar o total guardado." quando houver
 *    (`caixinha.metasVinculadas`, vindo de GET /api/caixinhas).
 * Inputs com 44px de altura e 16px de fonte (sem zoom no iOS).
 */
import { useState } from 'react';
import { NOME_CAIXINHA_MAX, validarCaixinha } from '../lib/caixinhas.js';
import CategoriaPonto from './CategoriaPonto.jsx';
import Money from './Money.jsx';
import { AcoesLinha, CAMPO_EDICAO, CLASSE_EDICAO, CLASSE_LINHA } from './PaginaLancamentos.jsx';

const INPUT = CAMPO_EDICAO; // mesmo campo da edição em Despesas/Receitas

export default function CaixinhaItem({ caixinha, cor, onSalvar, onExcluir, pendente = false }) {
  const [modo, setModo] = useState('ver'); // 'ver' | 'editar' | 'excluir'
  const [nome, setNome] = useState('');
  const [valor, setValor] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  function editar() {
    setNome(caixinha.nome);
    setValor(String(caixinha.valor));
    setErro('');
    setModo('editar');
  }

  async function salvar() {
    const r = validarCaixinha(nome, valor);
    if (r.erro) return setErro(r.erro);
    setErro('');
    setSalvando(true);
    try {
      await onSalvar(caixinha, { nome: r.nome, valor: r.valor });
      setModo('ver');
    } catch (err) {
      setErro(err.response?.data?.message || err.message || 'Não foi possível salvar.');
    } finally {
      setSalvando(false);
    }
  }

  // ---------- Edição ----------
  if (modo === 'editar') {
    return (
      <li
        className={CLASSE_EDICAO}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            salvar();
          } else if (e.key === 'Escape') setModo('ver');
        }}
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            maxLength={NOME_CAIXINHA_MAX}
            aria-label="Nome da caixinha"
            autoFocus
            className={INPUT}
          />
          <input
            type="number"
            step="0.01"
            min="0"
            inputMode="decimal"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            aria-label="Valor da caixinha em reais"
            className={`${INPUT} num sm:w-40 sm:shrink-0`}
          />
        </div>
        {erro && (
          <p role="alert" className="text-sm text-negative">
            {erro}
          </p>
        )}
        <div className="flex gap-2 [&>button]:flex-1 sm:[&>button]:flex-none">
          <button
            type="button"
            onClick={salvar}
            disabled={salvando}
            className="min-h-[44px] rounded bg-accent px-4 text-sm font-medium text-bg hover:opacity-90 disabled:opacity-60"
          >
            {salvando ? 'Salvando…' : 'Salvar'}
          </button>
          <button
            type="button"
            onClick={() => setModo('ver')}
            className="min-h-[44px] rounded border border-border px-4 text-sm text-muted hover:text-fg"
          >
            Cancelar
          </button>
        </div>
      </li>
    );
  }

  // ---------- Visualização (+ confirmação de exclusão) ----------
  return (
    <li>
      {/* Linha: bolinha | nome | valor | ações (hover). */}
      <div className={`${CLASSE_LINHA} min-h-[48px] grid-cols-[auto_minmax(0,1fr)_auto_auto]`}>
        <CategoriaPonto cor={cor} />
        <p className="break-words text-sm">{caixinha.nome}</p>
        <Money value={caixinha.valor} className="text-sm font-medium" />
        <AcoesLinha nome={caixinha.nome} onEditar={editar} onExcluir={() => setModo('excluir')} oculto={pendente} />
      </div>

      {modo === 'excluir' && (
        <div role="alert" className={`${CLASSE_EDICAO} text-sm`}>
          <p>
            Excluir <span className="font-medium">"{caixinha.nome}"</span>?{' '}
            <Money value={caixinha.valor} /> sai do total guardado.
          </p>
          {/* Metas que acompanham esta caixinha voltam a usar o total guardado (nada é apagado). */}
          {caixinha.metasVinculadas > 0 && (
            <p className="text-xs text-accent">
              {caixinha.metasVinculadas === 1
                ? '1 meta acompanha esta caixinha e voltará a usar o total guardado.'
                : `${caixinha.metasVinculadas} metas acompanham esta caixinha e voltarão a usar o total guardado.`}
            </p>
          )}
          <div className="flex gap-2 [&>button]:flex-1 sm:[&>button]:flex-none">
            <button
              type="button"
              onClick={() => {
                setModo('ver');
                onExcluir(caixinha);
              }}
              className="min-h-[44px] rounded bg-negative px-4 font-medium text-bg hover:opacity-90"
            >
              Excluir
            </button>
            <button
              type="button"
              onClick={() => setModo('ver')}
              className="min-h-[44px] rounded border border-border px-4 text-muted hover:text-fg"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
