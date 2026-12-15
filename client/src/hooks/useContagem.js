/**
 * useContagem — faz um número "contar" até o valor alvo (~600ms, ease-out).
 *
 * - Na 1ª vez conta a partir de 0; depois, a partir do valor que estava NA TELA (ao trocar de mês ou
 *   editar uma caixinha, conta do valor anterior até o novo).
 * - Termina SEMPRE no valor exato (o último quadro usa `alvo`, sem arredondamento).
 * - Com `prefers-reduced-motion` devolve o alvo direto (sem animação).
 * Usado por <Money animado>. Sem biblioteca: só requestAnimationFrame.
 *
 * @param   {number} alvo
 * @param   {number} [duracao]  ms (padrão: DURACAO.contagem)
 * @returns {number} o valor a desenhar neste quadro
 */
import { useEffect, useRef, useState } from 'react';
import { DURACAO, easeOut, prefereMenosMovimento } from '../lib/movimento.js';

export function useContagem(alvo, duracao = DURACAO.contagem) {
  const final = Number(alvo) || 0;
  const [atual, setAtual] = useState(() => (prefereMenosMovimento() ? final : 0));
  const atualRef = useRef(atual); // valor desenhado agora (ponto de partida da próxima contagem)
  atualRef.current = atual;

  useEffect(() => {
    if (prefereMenosMovimento() || atualRef.current === final) {
      setAtual(final);
      return undefined;
    }
    const inicio = atualRef.current;
    const t0 = performance.now();
    let id;
    const passo = (agora) => {
      const t = Math.min((agora - t0) / duracao, 1);
      setAtual(t < 1 ? inicio + (final - inicio) * easeOut(t) : final);
      if (t < 1) id = requestAnimationFrame(passo);
    };
    id = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(id);
  }, [final, duracao]);

  return atual;
}
