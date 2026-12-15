/**
 * AvisoDesfazer — o aviso (toast) PADRÃO do painel: discreto, temporário, FIXO no canto de baixo da tela
 * (acima da barra inferior no celular; no desktop, canto inferior direito), sem empurrar o conteúdo.
 * Entra deslizando 8px de baixo (200ms; nada com reduced-motion) e some sozinho em ~6 s.
 *
 * Não é usado direto pelas páginas: quem o mostra é o <AvisosProvider> (context/AvisosContext.jsx),
 * que garante UM aviso por vez e cuida da regra do "Desfazer" (inclusive a exclusão adiada).
 *
 * Props:
 *  - mensagem {string}
 *  - tipo     {'normal' | 'erro'}  erro = borda e texto vermelhos (ex.: "Não foi possível salvar.").
 *  - acao     {{ rotulo: string, executar: () => Promise<void> | void } | null}
 *             o botão dourado do aviso ("Desfazer", "Tentar de novo").
 *  - onFechar {(motivo: 'tempo' | 'fechar' | 'acao') => void}  chamado ao sumir.
 *  - duracao  {number}  ms (padrão 6000). O tempo recomeça se a mensagem mudar.
 */
import { useEffect, useState } from 'react';

export const DURACAO_AVISO = 6000;

export default function AvisoDesfazer({ mensagem, tipo = 'normal', acao = null, onFechar, duracao = DURACAO_AVISO }) {
  const [ocupado, setOcupado] = useState(false);

  // Some sozinho depois de `duracao`.
  useEffect(() => {
    const id = setTimeout(() => onFechar('tempo'), duracao);
    return () => clearTimeout(id);
  }, [mensagem, duracao, onFechar]);

  async function executar() {
    setOcupado(true);
    try {
      await acao.executar();
    } finally {
      onFechar('acao');
    }
  }

  const erro = tipo === 'erro';
  return (
    <div
      role={erro ? 'alert' : 'status'}
      className={[
        'aviso-entra fixed inset-x-3 bottom-[calc(64px+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center gap-3',
        'rounded border bg-surface px-4 py-3 text-sm shadow-lg shadow-black/50 md:inset-x-auto md:bottom-6 md:right-6',
        erro ? 'border-negative text-negative' : 'border-border',
      ].join(' ')}
    >
      <span className="min-w-0 flex-1">{mensagem}</span>
      {acao && (
        <button
          type="button"
          onClick={executar}
          disabled={ocupado}
          className="min-h-[36px] shrink-0 rounded px-1 font-medium text-accent transition-opacity hover:opacity-80 disabled:opacity-60"
        >
          {acao.rotulo}
        </button>
      )}
      <button
        type="button"
        onClick={() => onFechar('fechar')}
        aria-label="Fechar aviso"
        className="min-h-[36px] shrink-0 rounded px-1 text-muted transition-colors hover:text-fg"
      >
        ✕
      </button>
    </div>
  );
}
