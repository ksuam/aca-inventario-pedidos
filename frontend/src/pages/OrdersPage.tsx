import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { ordersApi } from '../api/endpoints';
import type { OrderStatus, OrderSummary } from '../api/types';
import { StatusBadge } from '../components/ui/Badge';
import { ButtonLink } from '../components/ui/Button';
import { DataTable } from '../components/ui/DataTable';
import type { Column } from '../components/ui/DataTable';
import { controlClass } from '../components/ui/Field';
import { Card, PageHeader } from '../components/ui/Layout';
import { Pagination, SearchBar } from '../components/ui/ListControls';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States';
import { formatDateTime, formatMoney, STATUS_LABEL } from '../lib/format';
import { useListParams } from '../lib/hooks';

const FILTERS = ['status'] as const;

const columns: Column<OrderSummary>[] = [
  {
    header: 'Pedido',
    primary: true,
    cell: (o) => (
      <Link to={`/pedidos/${o.id}`} className="font-medium text-ink hover:text-brand-700 hover:underline">
        <span className="num">#{o.id}</span> · {o.customer.name}
      </Link>
    ),
  },
  { header: 'Fecha', cell: (o) => formatDateTime(o.createdAt) },
  { header: 'Ítems', className: 'text-right', hideOnMobile: true, cell: (o) => <span className="num">{o._count.items}</span> },
  { header: 'Total', className: 'text-right', cell: (o) => <span className="num font-medium">{formatMoney(o.total)}</span> },
  { header: 'Estado', cell: (o) => <StatusBadge status={o.status} /> },
];

export function OrdersPage() {
  const list = useListParams(FILTERS);
  const status = list.filters.status as OrderStatus | '';

  const query = useQuery({
    queryKey: ['orders', list.page, list.search, status],
    queryFn: () => ordersApi.list({ page: list.page, search: list.search, status: status || undefined }),
    placeholderData: keepPreviousData,
  });
  const filtered = Boolean(list.search || status);

  return (
    <>
      <PageHeader
        title="Pedidos"
        description="Confirmar un pedido descuenta el stock; cancelarlo lo devuelve."
        actions={<ButtonLink to="/pedidos/nuevo">Nuevo pedido</ButtonLink>}
      />
      <Card bodyClassName="">
        <SearchBar
          label="Buscar pedidos"
          placeholder="Número, cliente o documento"
          value={list.search}
          onChange={list.setSearch}
        >
          <label className="sr-only" htmlFor="filter-status">Estado</label>
          <select
            id="filter-status"
            className={`${controlClass} sm:w-44`}
            value={status}
            onChange={(e) => list.setFilter('status', e.target.value)}
          >
            <option value="">Todos los estados</option>
            {(Object.keys(STATUS_LABEL) as OrderStatus[]).map((s) => (
              <option key={s} value={s}>{STATUS_LABEL[s]}</option>
            ))}
          </select>
        </SearchBar>
        {query.isPending && <LoadingState />}
        {query.isError && <ErrorState error={query.error} onRetry={() => query.refetch()} />}
        {query.data && query.data.data.length === 0 && (
          <EmptyState
            title={filtered ? 'Ningún pedido coincide' : 'Aún no hay pedidos'}
            description={filtered ? 'Prueba con otra búsqueda o cambia el estado.' : undefined}
            action={!filtered && <ButtonLink to="/pedidos/nuevo">Registrar el primero</ButtonLink>}
          />
        )}
        {query.data && query.data.data.length > 0 && (
          <>
            <DataTable caption="Pedidos" columns={columns} rows={query.data.data} rowKey={(o) => o.id} />
            <Pagination {...query.data.meta} onPage={list.setPage} />
          </>
        )}
      </Card>
    </>
  );
}
