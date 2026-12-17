import type { ReactNode } from 'react';
import { createBrowserRouter, Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from './auth/AuthContext';
import { AppLayout } from './components/AppLayout';
import { LoadingState } from './components/ui/States';
import { CategoriesPage } from './pages/CategoriesPage';
import { CustomersPage } from './pages/CustomersPage';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { OrderDetailPage } from './pages/OrderDetailPage';
import { OrderFormPage } from './pages/OrderFormPage';
import { OrdersPage } from './pages/OrdersPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ProductFormPage } from './pages/ProductFormPage';
import { ProductsPage } from './pages/ProductsPage';

/** Ruta protegida (equivale a un CanActivate de Angular). La API vuelve a comprobar el permiso. */
function RequireAuth({ adminOnly = false }: { adminOnly?: boolean }) {
  const { user, checking, isAdmin } = useAuth();
  const location = useLocation();
  if (checking) return <LoadingState label="Comprobando sesión…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (adminOnly && !isAdmin) return <Navigate to="/" replace />;
  return <Outlet />;
}

function PublicOnly({ children }: { children: ReactNode }) {
  const { user, checking } = useAuth();
  if (checking) return <LoadingState label="Comprobando sesión…" />;
  return user ? <Navigate to="/" replace /> : children;
}

export const router = createBrowserRouter([
  {
    path: '/login',
    element: (
      <PublicOnly>
        <LoginPage />
      </PublicOnly>
    ),
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <DashboardPage /> },
          { path: 'productos', element: <ProductsPage /> },
          { path: 'productos/:id', element: <ProductDetailPage /> },
          { path: 'categorias', element: <CategoriesPage /> },
          { path: 'clientes', element: <CustomersPage /> },
          { path: 'pedidos', element: <OrdersPage /> },
          { path: 'pedidos/nuevo', element: <OrderFormPage /> },
          { path: 'pedidos/:id', element: <OrderDetailPage /> },
          { path: 'pedidos/:id/editar', element: <OrderFormPage /> },
          {
            element: <RequireAuth adminOnly />,
            children: [
              { path: 'productos/nuevo', element: <ProductFormPage /> },
              { path: 'productos/:id/editar', element: <ProductFormPage /> },
            ],
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);
