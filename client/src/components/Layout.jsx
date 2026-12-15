/**
 * Layout — moldura das telas autenticadas, RESPONSIVO.
 *
 * Breakpoint de virada: `md` (768px, padrão do Tailwind).
 *
 *  - >= md (desktop): BARRA LATERAL fixa, colada na borda esquerda, 248px, altura total, fundo sólido
 *    (`surface`, #111418) e borda direita (`border`):
 *       • topo: marca (logo 36px com borda fina + "Painel Financeiro" 14px + "Controle pessoal" 11px);
 *       • menu em 3 GRUPOS com rótulo pequeno: VISÃO GERAL (Resumo), LANÇAMENTOS (Receitas, Despesas)
 *         e PATRIMÔNIO (Porquinho, Metas). Cada item = quadradinho de 30px com o ícone + texto 14px:
 *           normal → quadradinho escuro, texto/ícone cinza; ícone de Receitas verde e de Despesas
 *                    vermelho (as cores de receita/despesa do painel);
 *           ativo  → quadradinho DOURADO com ícone escuro, texto dourado claro, fundo com degradê
 *                    dourado suave e borda interna de 1px; `aria-current="page"` (o NavLink já põe);
 *           hover  → fundo um pouco mais claro (150ms). Foco por teclado: anel dourado (index.css);
 *       • em Despesas, a pílula "N a pagar" (despesas do MÊS SELECIONADO não pagas — o mesmo mês do
 *         seletor, compartilhado entre as páginas; context/PendentesContext.jsx); com N = 0 não aparece;
 *       • rodapé: o usuário numa linha simples (avatar com a inicial, nome completo e "Sair"). O nome leva
 *         ao Perfil; "Sair" sai da conta — dois alvos de clique separados.
 *  - <  md (mobile): a barra lateral some. Entram uma barra fina no topo (título + avatar com menu
 *    Perfil/Sair — <MenuUsuario>) e a BARRA DE BAIXO fixa com as 5 telas, no mesmo estilo: item ativo com
 *    quadradinho dourado, Receitas verde e Despesas vermelho no estado normal e, em Despesas, um
 *    pontinho dourado quando há algo a pagar (sem número). O <main> ganha `pb-24` para o conteúdo não
 *    ficar atrás dela.
 *
 * Responsabilidades além do layout: proteger a área logada (sem sessão → /login; carregando → aviso).
 * Não recebe props — usa AuthContext + react-router. Rotas e ícones são os mesmos de antes.
 */
import { NavLink, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { ICONE_NAV } from './IconesNav.jsx';
import MenuUsuario from './MenuUsuario.jsx';
import { CategoriasProvider } from '../context/CategoriasContext.jsx';
import { AvisosProvider } from '../context/AvisosContext.jsx';
import { PendentesProvider, usePendentes } from '../context/PendentesContext.jsx';
import { MesSelecionadoProvider } from '../context/MesSelecionadoContext.jsx';
import { rotuloMes } from '../lib/mes.js';
import { inicialDoUsuario, nomeExibido } from '../lib/usuario.js';

// Grupos do menu (sidebar). A barra de baixo do celular usa os mesmos itens, na mesma ordem
// (Resumo, Receitas, Despesas, Porquinho, Metas). `tom`: cor própria do ícone no estado normal.
const GRUPOS = [
  { rotulo: 'Visão geral', itens: [{ to: '/resumo', label: 'Resumo' }] },
  {
    rotulo: 'Lançamentos',
    itens: [
      { to: '/receitas', label: 'Receitas', tom: 'text-positive' },
      { to: '/despesas', label: 'Despesas', tom: 'text-negative', pendentes: true },
    ],
  },
  {
    rotulo: 'Patrimônio',
    itens: [
      { to: '/porquinho', label: 'Porquinho' }, // caixinhas: onde o dinheiro guardado está
      { to: '/metas', label: 'Metas' },
    ],
  },
];
const NAV = GRUPOS.flatMap((g) => g.itens);

/** Texto completo do aviso, para leitor de tela e dica: "1 despesa a pagar em novembro de 2026". */
const textoPendentes = (n, mes) => `${n} ${n === 1 ? 'despesa' : 'despesas'} a pagar em ${rotuloMes(mes).toLowerCase()}`;

// Tons do menu que não são variáveis do tema (derivados do Grafite, só da navegação):
//   #171c22 quadradinho normal · #8b97a2 texto/ícone normal · #151a20 hover da linha ·
//   #1a1306 ícone sobre o dourado · #E8C27A texto do item ativo · #5f6a74 rótulo dos grupos.
// Dourado com transparência (#D4A24C + alfa em hex) no fundo/borda do ativo e na pílula.

/** Linha de um item da sidebar (~44px, raio 10px, padding 6px 8px). */
function classeItem({ isActive }) {
  return [
    'flex min-h-[44px] items-center gap-3 rounded-[10px] px-2 py-1.5 text-sm transition-colors duration-rapida',
    isActive
      ? 'bg-[linear-gradient(90deg,#D4A24C22,#D4A24C08)] font-semibold text-[#E8C27A] shadow-[inset_0_0_0_1px_#D4A24C33]'
      : 'text-[#8b97a2] hover:bg-[#151a20]',
  ].join(' ');
}

/** Quadradinho do ícone (30px, raio 9px): dourado no ativo; escuro com a cor do item no normal. */
function QuadroIcone({ item, ativo, tamanho = 30, icone = 17 }) {
  const Icone = ICONE_NAV[item.to];
  return (
    <span
      aria-hidden="true"
      style={{ width: tamanho, height: tamanho }}
      className={[
        'flex shrink-0 items-center justify-center rounded-[9px] transition-colors duration-rapida',
        ativo ? 'bg-accent text-[#1a1306]' : `bg-[#171c22] ${item.tom ?? 'text-[#8b97a2]'}`,
      ].join(' ')}
    >
      <Icone size={icone} />
    </span>
  );
}

/** Barra lateral do desktop: marca, grupos do menu e o usuário embaixo. */
function BarraLateral({ user, onSair }) {
  const { quantidade, mes } = usePendentes(); // do MÊS SELECIONADO (context/MesSelecionadoContext.jsx)
  return (
    <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-20 md:flex md:w-[248px] md:flex-col md:border-r md:border-border md:bg-surface">
      {/* ---------- Marca ---------- */}
      <div className="flex items-center gap-3 border-b border-border px-4 py-5">
        <img
          src="/icon-192.png"
          alt=""
          width="36"
          height="36"
          className="h-9 w-9 shrink-0 rounded-[10px] border border-border object-cover"
        />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold leading-tight tracking-tight">Painel Financeiro</p>
          <p className="mt-0.5 truncate text-[11px] text-muted">Controle pessoal</p>
        </div>
      </div>

      {/* ---------- Menu em grupos (cada grupo é uma lista com o rótulo como título) ---------- */}
      <nav aria-label="Menu principal" className="flex-1 overflow-y-auto px-3 pb-3">
        {GRUPOS.map((grupo) => (
          <div key={grupo.rotulo} role="group" aria-labelledby={`grupo-${grupo.rotulo}`}>
            <p
              id={`grupo-${grupo.rotulo}`}
              className="px-3 pb-1.5 pt-3.5 text-[10px] font-medium uppercase tracking-[0.1em] text-[#5f6a74]"
            >
              {grupo.rotulo}
            </p>
            <div className="flex flex-col gap-0.5">
              {grupo.itens.map((item) => (
                <NavLink key={item.to} to={item.to} className={classeItem}>
                  {({ isActive }) => (
                    <>
                      <QuadroIcone item={item} ativo={isActive} />
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      {/* Pílula "N a pagar" do mês selecionado (só em Despesas, só com N > 0). O texto
                          curto fica visível; o leitor de tela e a dica dizem o mês. */}
                      {item.pendentes && quantidade > 0 && (
                        <span
                          title={textoPendentes(quantidade, mes)}
                          className="shrink-0 rounded-full bg-[#D4A24C22] px-2 py-0.5 text-[11px] font-medium text-accent"
                        >
                          <span aria-hidden="true">{quantidade} a pagar</span>
                          <span className="sr-only">{textoPendentes(quantidade, mes)}</span>
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* ---------- Usuário: linha simples, colada embaixo ----------
          Dois alvos separados: o bloco avatar+nome é um link para o Perfil; "Sair" é um botão. */}
      <div className="flex items-center gap-3 border-t border-border px-4 py-3">
        <NavLink
          to="/perfil"
          title="Abrir perfil"
          className={({ isActive }) =>
            `flex min-w-0 flex-1 items-center gap-3 rounded-[10px] py-1 transition-colors duration-rapida hover:text-fg ${isActive ? 'text-[#E8C27A]' : 'text-fg'}`
          }
        >
          {/* Avatar: círculo de 32px com a inicial do nome em dourado. */}
          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-[#171c22] text-sm font-semibold text-accent"
          >
            {inicialDoUsuario(user)}
          </span>
          <span className="min-w-0 truncate text-[13px] font-semibold">{nomeExibido(user)}</span>
        </NavLink>
        <button
          type="button"
          onClick={onSair}
          className="min-h-[32px] shrink-0 rounded px-1 text-[11px] font-medium text-accent transition-opacity duration-rapida hover:opacity-80"
        >
          Sair
        </button>
      </div>
    </aside>
  );
}

/** Barra de baixo do celular: as 5 telas, mesmo estilo de cores; pontinho em Despesas se N > 0. */
function BarraInferior() {
  const { quantidade, mes } = usePendentes(); // mesmo número da pílula (mês selecionado)
  return (
    <nav
      aria-label="Menu principal"
      className="fixed inset-x-0 bottom-0 z-10 flex border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {NAV.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          // `min-w-0 flex-1`: os 5 itens dividem a largura por igual (sem rolagem horizontal).
          className={({ isActive }) =>
            `flex min-h-[56px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] ${isActive ? 'font-semibold text-[#E8C27A]' : 'text-[#8b97a2]'}`
          }
        >
          {({ isActive }) => (
            <>
              <span className="relative">
                <QuadroIcone item={item} ativo={isActive} tamanho={28} icone={16} />
                {item.pendentes && quantidade > 0 && (
                  <>
                    {/* Pontinho dourado (sem número); o texto fica para o leitor de tela. */}
                    <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-accent ring-2 ring-surface" />
                    <span className="sr-only">({textoPendentes(quantidade, mes)})</span>
                  </>
                )}
              </span>
              <span className="max-w-full truncate">{item.label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

export default function Layout() {
  const { user, loading, logout } = useAuth();

  if (loading) return <div className="p-8 text-muted">Carregando…</div>;
  if (!user) return <Navigate to="/login" replace />;

  return (
    // Contador "a pagar" do menu (context/PendentesContext.jsx) — por fora de tudo: a sidebar, a
    // barra de baixo e a tela de Despesas (que o atualiza na hora) leem o mesmo número.
    // Mês selecionado COMPARTILHADO (Resumo, Receitas, Despesas e a pílula) — por fora do contador,
    // que depende dele.
    <MesSelecionadoProvider>
      <PendentesProvider>
        <div className="min-h-screen md:flex">
          <BarraLateral user={user} onSair={logout} />

          {/* ===================== TOP BAR — só em < md ===================== */}
          <header className="flex items-center justify-between border-b border-border bg-surface px-4 md:hidden">
            <span className="font-semibold tracking-tight">Painel Financeiro</span>
            {/* Avatar com menu (Perfil / Sair): mantém a barra inferior só com as 5 telas. */}
            <MenuUsuario user={user} onSair={logout} />
          </header>

          {/* ===================== CONTEÚDO ===================== */}
          {/* `md:ml-[248px]`: começa depois da barra lateral. Dentro, as páginas usam o contêiner
              centralizado `.container-pagina` (até 1120px), que continua centrado no espaço que sobra.
              Padding lateral: 16/24px no celular, 32px (`md`) e 40px (`lg`). `min-w-0` deixa o <main>
              encolher dentro do flex (sem rolagem horizontal). */}
          <main className="min-w-0 flex-1 px-4 py-6 pb-24 sm:px-6 md:ml-[248px] md:px-8 md:pb-8 lg:px-10">
            <div className="mx-auto max-w-[1400px]">
              {/* Categorias personalizadas do usuário, compartilhadas por todas as telas logadas. */}
              {/* Avisos com "Desfazer" (um por vez, fixos no canto de baixo) — context/AvisosContext.jsx. */}
              <CategoriasProvider>
                <AvisosProvider>
                  <Outlet />
                </AvisosProvider>
              </CategoriasProvider>
            </div>
          </main>

          <BarraInferior />
        </div>
      </PendentesProvider>
    </MesSelecionadoProvider>
  );
}
