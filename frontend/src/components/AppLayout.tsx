import { NavLink, Outlet } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { Button } from './ui/Button';

const NAV = [
  { to: '/', label: 'Panel', end: true },
  { to: '/pedidos', label: 'Pedidos' },
  { to: '/productos', label: 'Productos' },
  { to: '/categorias', label: 'Categorías' },
  { to: '/clientes', label: 'Clientes' },
];

export function Logo() {
  return (
    <span className="flex items-center gap-2 font-semibold tracking-tight text-ink">
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden="true">
        <rect width="32" height="32" rx="7" className="fill-brand-600" />
        <path d="M8 11h16v4H8zM8 17h10v4H8z" fill="#fff" />
      </svg>
      StockPyme
    </span>
  );
}

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center rounded-control px-3 h-9 text-sm font-medium whitespace-nowrap transition-colors ${
    isActive ? 'bg-brand-50 text-brand-700' : 'text-ink-muted hover:bg-line/60 hover:text-ink'
  }`;

/** Marco de las páginas autenticadas: barra superior, menú y contenido. */
export function AppLayout() {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-dvh">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-surface focus:px-3 focus:py-2"
      >
        Saltar al contenido
      </a>
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 lg:px-6">
          <Logo />
          <div className="flex items-center gap-3">
            <p className="hidden text-right text-sm leading-tight sm:block">
              <span className="block font-medium">{user?.name}</span>
              <span className="text-xs text-ink-muted">
                {user?.role === 'ADMIN' ? 'Administrador' : 'Vendedor'}
              </span>
            </p>
            <Button variant="secondary" size="sm" onClick={logout}>
              Cerrar sesión
            </Button>
          </div>
        </div>
        {/* Menú en móvil y tableta: fila desplazable bajo la barra */}
        <nav aria-label="Principal" className="border-t border-line lg:hidden">
          <ul className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 py-2">
            {NAV.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={item.end} className={linkClass}>
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <div className="mx-auto flex max-w-7xl gap-8 px-4 lg:px-6">
        <nav aria-label="Principal" className="sticky top-14 hidden h-fit w-48 shrink-0 py-8 lg:block">
          <ul className="flex flex-col gap-1">
            {NAV.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={item.end} className={linkClass}>
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
          <p className="mt-8 border-t border-line pt-4 text-xs text-ink-muted">
            Ferretería El Tornillo · negocio ficticio con datos de prueba
          </p>
        </nav>
        <main id="contenido" tabIndex={-1} className="min-w-0 flex-1 py-6 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
