/**
 * useTransicaoMes — a "troca de mês" suave: quando `mes` muda (seletor ou "Hoje"), o conteúdo faz um
 * fade rápido (200ms) com um deslize de 8px de baixo para cima, SEM a página mudar de altura no meio:
 *
 *  1. ao trocar o mês, o contêiner GUARDA a altura que tinha (min-height = altura anterior), então o
 *     esqueleto/carregamento não encolhe a página nem faz a rolagem "pular";
 *  2. quando os dados do novo mês chegam (`carregando` = false), toca a animação de entrada
 *     (Web Animations API: opacity 0→1 e translateY 8px→0) e solta a altura mínima.
 * Não remonta nada (não usa `key`): estados abertos da página continuam como estão.
 * Com `prefers-reduced-motion`: sem animação (a altura mínima continua evitando o salto).
 * A navegação de meses (MES_INICIAL, mês atual) continua a cargo do seletor — aqui é só visual.
 *
 * @param {string}  mes
 * @param {boolean} carregando
 * @returns {import('react').RefObject<HTMLElement>}  ref para pôr no contêiner do conteúdo do mês
 */
import { useEffect, useLayoutEffect, useRef } from 'react';
import { DURACAO, prefereMenosMovimento } from '../lib/movimento.js';

export function useTransicaoMes(mes, carregando) {
  const ref = useRef(null);
  const mesAnterior = useRef(mes);
  const trocou = useRef(false); // houve troca de mês ainda não animada

  // 1) Mês mudou: congela a altura atual ANTES de pintar o carregamento.
  useLayoutEffect(() => {
    if (mesAnterior.current === mes) return;
    mesAnterior.current = mes;
    trocou.current = true;
    const el = ref.current;
    if (el) el.style.minHeight = `${el.offsetHeight}px`;
  }, [mes]);

  // 2) Dados chegaram: anima a entrada e solta a altura.
  useEffect(() => {
    if (carregando || !trocou.current) return;
    trocou.current = false;
    const el = ref.current;
    if (!el) return;
    const soltar = () => {
      el.style.minHeight = '';
    };
    if (prefereMenosMovimento() || !el.animate) return soltar();
    const anim = el.animate(
      [
        { opacity: 0, transform: 'translateY(8px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: DURACAO.media, easing: 'cubic-bezier(0, 0, 0.2, 1)' },
    );
    anim.onfinish = soltar;
    anim.oncancel = soltar;
  }, [carregando]);

  return ref;
}
