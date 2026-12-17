import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { allPages, categoriesApi, productsApi } from '../api/endpoints';
import type { Product } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Badge, StockBadge } from '../components/ui/Badge';
import { ButtonLink } from '../components/ui/Button';
import { DataTable } from '../components/ui/DataTable';
import type { Column } from '../components/ui/DataTable';
import { controlClass } from '../components/ui/Field';
import { Card, PageHeader } from '../components/ui/Layout';
import { Pagination, SearchBar } from '../components/ui/ListControls';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States';
import { formatMoney } from '../lib/format';
import { useListParams } from '../lib/hooks';

const FILTERS = ['categoryId', 'active', 'lowStock'] as const;

const columns: Column<Product>[] = [
  {
    header: 'Producto',
    primary: true,
    cell: (p) => (
      <Link to={`/productos/${p.id}`} className="group block">
        <span className="font-medium text-ink group-hover:text-brand-700 group-hover:underline">{p.name}</span>
        <span className="num block text-xs text-ink-muted">{p.sku}</span>
      </Link>
    ),
  },
  { header: 'Categoría', cell: (p) => p.category.name, hideOnMobile: true },
  { header: 'Precio', className: 'text-right', cell: (p) => <span className="num">{formatMoney(p.price)}</span> },
  {
    header: 'Stock',
    className: 'text-right',
    cell: (p) => (
      <span className="inline-flex items-center gap-2">
        <StockBadge stock={p.stock} minStock={p.minStock} />
        <span className="num font-medium">{p.stock}</span>
      </span>
    ),
  },
  {
    header: 'Estado',
    cell: (p) => (p.active ? <Badge tone="ok">Activo</Badge> : <Badge>Inactivo</Badge>),
  },
];

export function ProductsPage() {
  const { isAdmin } = useAuth();
  const list = useListParams(FILTERS);
  const { categoryId, active, lowStock } = list.filters;

  const categories = useQuery({
    queryKey: ['categories', 'all'],
    queryFn: () => allPages((q) => categoriesApi.list(q)),
    staleTime: 60_000,
  });
  const query = useQuery({
    queryKey: ['products', list.page, list.search, list.filters],
    queryFn: () =>
      productsApi.list({
        page: list.page,
        search: list.search,
        categoryId: categoryId ? Number(categoryId) : undefined,
        active: (active || 'all') as 'true' | 'false' | 'all',
        lowStock: lowStock === 'true' ? 'true' : undefined,
      }),
    placeholderData: keepPreviousData,
  });

  const filtered = Boolean(list.search || categoryId || active || lowStock);

  return (
    <>
      <PageHeader
        title="Productos"
        description="Catálogo con precios y existencias. El stock cambia solo con movimientos y pedidos."
        actions={isAdmin && <ButtonLink to="/productos/nuevo">Nuevo producto</ButtonLink>}
      />
      <Card bodyClassName="">
        <SearchBar
          label="Buscar productos"
          placeholder="Buscar por nombre o SKU"
          value={list.search}
          onChange={list.setSearch}
        >
          <label className="sr-only" htmlFor="filter-category">Categoría</label>
          <select
            id="filter-category"
            className={`${controlClass} sm:w-48`}
            value={categoryId}
            onChange={(e) => list.setFilter('categoryId', e.target.value)}
          >
            <option value="">Todas las categorías</option>
            {categories.data?.data.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <label className="sr-only" htmlFor="filter-active">Estado</label>
          <select
            id="filter-active"
            className={`${controlClass} sm:w-36`}
            value={active}
            onChange={(e) => list.setFilter('active', e.target.value)}
          >
            <option value="">Todos</option>
            <option value="true">Activos</option>
            <option value="false">Inactivos</option>
          </select>
          <label className="flex items-center gap-2 text-sm whitespace-nowrap">
            <input
              type="checkbox"
              className="size-4 accent-brand-600"
              checked={lowStock === 'true'}
              onChange={(e) => list.setFilter('lowStock', e.target.checked ? 'true' : '')}
            />
            Solo stock bajo
          </label>
        </SearchBar>

        {query.isPending && <LoadingState />}
        {query.isError && <ErrorState error={query.error} onRetry={() => query.refetch()} />}
        {query.data && query.data.data.length === 0 && (
          <EmptyState
            title={filtered ? 'Ningún producto coincide' : 'Aún no hay productos'}
            description={filtered ? 'Prueba con otra búsqueda o quita los filtros.' : undefined}
            action={!filtered && isAdmin && <ButtonLink to="/productos/nuevo">Crear el primero</ButtonLink>}
          />
        )}
        {query.data && query.data.data.length > 0 && (
          <div aria-busy={query.isFetching}>
            <DataTable caption="Productos" columns={columns} rows={query.data.data} rowKey={(p) => p.id} />
            <Pagination {...query.data.meta} onPage={list.setPage} />
          </div>
        )}
      </Card>
    </>
  );
}
