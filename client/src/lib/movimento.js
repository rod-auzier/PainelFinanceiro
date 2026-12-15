/**
 * Movimento — o lado JS dos TOKENS DE MOVIMENTO (os valores "oficiais" ficam em src/index.css, no
 * :root; aqui só o que o JavaScript precisa para animar números e a troca de mês).
 *
 * Regra de ouro: com `prefers-reduced-motion: reduce` NADA anima — mostramos o estado final direto.
 */

/** Durações (ms) — as mesmas de --dur-* em index.css. */
export const DURACAO = { rapida: 150, media: 200, lenta: 300, barra: 400, contagem: 600 };

/** ease-out (cúbica): começa rápido e desacelera no fim — o mesmo "sentimento" de --ease-saida. */
export const easeOut = (t) => 1 - (1 - t) ** 3;

/** `true` se o usuário pediu menos movimento no sistema (ou se não dá para saber: sem window). */
export function prefereMenosMovimento() {
  if (typeof window === 'undefined' || !window.matchMedia) return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
