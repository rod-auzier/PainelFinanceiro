/**
 * Money — exibe um valor monetário (R$) já formatado, em **fonte
 * monoespaçada com `tabular-nums`** (classe `.num`). Assim os dígitos têm
 * largura fixa e as colunas de valores das tabelas ficam alinhadas.
 *
 * Props:
 *  - value     {number}   Valor em reais.
 *  - tone      {'positive' | 'negative' | 'auto' | 'plain'}  Cor do texto:
 *      • 'positive' → verde   (token --color-positive)
 *      • 'negative' → vermelho (token --color-negative)
 *      • 'auto'     → verde se value >= 0, vermelho se value < 0
 *      • 'plain'    → herda a cor do texto ao redor (padrão)
 *  - semCentavos {boolean} Mostra o valor arredondado, sem centavos ("R$ 2.195"). Só muda a
 *      exibição — usado onde falta espaço (centro da rosca). Padrão: false.
 *  - className  {string}   Classes extras (ex.: tamanho da fonte no hero do Resumo).
 *  - animado    {boolean}  O número CONTA de 0 (ou do valor anterior) até `value` em ~600ms
 *      (useContagem). Durante a contagem: mesma fonte mono tabular e formato R$ 0.000,00; a largura
 *      fica RESERVADA pelo valor final (texto invisível por baixo), então o layout não pula. Leitores
 *      de tela leem só o valor FINAL exato (o número que conta é `aria-hidden`). Padrão: false.
 *  - alinhar    {'esquerda' | 'direita'}  com `animado`: de que lado o número que conta fica preso
 *      dentro do espaço reservado (direita para valores alinhados à direita, ex.: Pago/Falta pagar).
 *
 * Componente puramente de apresentação.
 */
import { brl, brlInteiro } from '../lib/format.js';
import { useContagem } from '../hooks/useContagem.js';

const TONE_CLASS = {
  positive: 'text-positive',
  negative: 'text-negative',
  plain: '',
};

export default function Money({ value, tone = 'plain', semCentavos = false, className = '', animado = false, alinhar = 'esquerda' }) {
  if (animado) return <MoneyAnimado value={value} tone={tone} semCentavos={semCentavos} className={className} alinhar={alinhar} />;
  const cor =
    tone === 'auto'
      ? Number(value) >= 0
        ? TONE_CLASS.positive
        : TONE_CLASS.negative
      : TONE_CLASS[tone] ?? '';

  return <span className={`num ${cor} ${className}`.trim()}>{semCentavos ? brlInteiro(value) : brl(value)}</span>;
}

/** Versão que CONTA até o valor (ver prop `animado` no topo). Hook separado: só roda quando animado. */
function MoneyAnimado({ value, tone, semCentavos, className, alinhar }) {
  const atual = useContagem(value);
  const formatar = semCentavos ? brlInteiro : brl;
  // A cor segue o valor FINAL (não pisca de verde para vermelho no meio da contagem).
  const cor = tone === 'auto' ? (Number(value) >= 0 ? TONE_CLASS.positive : TONE_CLASS.negative) : TONE_CLASS[tone] ?? '';
  // Quem já pede `block` (valor grande numa linha própria) fica block; senão, inline-block.
  const exibicao = /(^|\s)block(\s|$)/.test(className) ? '' : 'inline-block';
  return (
    <span className={`num relative ${exibicao} ${cor} ${className}`.trim()}>
      {/* Reserva a largura do valor final (invisível) — o número que conta fica por cima. */}
      <span aria-hidden="true" className="invisible">{formatar(value)}</span>
      <span aria-hidden="true" className={`absolute top-0 whitespace-nowrap ${alinhar === 'direita' ? 'right-0' : 'left-0'}`}>
        {formatar(atual)}
      </span>
      <span className="sr-only">{formatar(value)}</span>
    </span>
  );
}
