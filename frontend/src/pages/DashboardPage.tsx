import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { dashboardApi } from '../api/endpoints';
import type { DashboardSummary, OrderStatus } from '../api/types';
import { StatusBadge } from '../components/ui/Badge';
import { ButtonLink } from '../components/ui/Button';
import { Card, PageHeader } from '../components/ui/Layout';
import { ErrorState, LoadingState } from '../components/ui/States';
import { formatDay, formatMoney } from '../lib/format';

const STATUSES: OrderStatus[] = ['PENDIENTE', 'CONFIRMADO', 'ENTREGADO', 'CANCELADO'];

export function DashboardPage() {
  const query = useQuery({ queryKey: ['dashboard'], queryFn: dashboardApi.summary });

  return (
    <>
      <PageHeader
        title="Panel"
        description="Resumen de ventas, pedidos e inventario."
        actions={<ButtonLink to="/pedidos/nuevo">Nuevo pedido</ButtonLink>}
      />
      {query.isPending && <LoadingState />}
      {query.isError && <ErrorState error={query.error} onRetry={() => query.refetch()} />}
      {query.data && <Summary data={query.data} />}
    </>
  );
}

function Summary({ data }: { data: DashboardSummary }) {
  const pending = data.ordersByStatus.PENDIENTE;
  return (
    <div className="flex flex-col gap-6">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label="Ventas" value={formatMoney(data.sales.total)} note={`${data.sales.orders} pedidos confirmados o entregados`} />
        <Metric label="Pedidos pendientes" value={String(pending)} note="Por confirmar" highlight={pending > 0} />
        <Metric label="Productos activos" value={String(data.totals.activeProducts)} note={`${data.lowStock.count} con stock bajo`} />
        <Metric label="Clientes" value={String(data.totals.customers)} note="Registrados" />
      </dl>

      <div className="grid gap-6 xl:grid-cols-[3fr_2fr]">
        <Card title="Ventas de los últimos 7 días">
          <SalesChart days={data.salesLast7Days} />
        </Card>
        <Card title="Pedidos por estado" bodyClassName="p-2">
          <ul className="divide-y divide-line">
            {STATUSES.map((s) => (
              <li key={s}>
                <Link
                  to={`/pedidos?status=${s}`}
                  className="flex items-center justify-between rounded-control px-3 py-3 hover:bg-canvas"
                >
                  <StatusBadge status={s} />
                  <span className="num text-lg font-medium">{data.ordersByStatus[s]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card
        title="Stock bajo"
        actions={
          data.lowStock.count > 0 && (
            <Link to="/productos?lowStock=true" className="text-sm font-medium text-brand-700 hover:underline">
              Ver todos ({data.lowStock.count})
            </Link>
          )
        }
        bodyClassName="p-2"
      >
        {data.lowStock.items.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-ink-muted">
            Todo el stock está por encima del mínimo.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {data.lowStock.items.map((p) => (
              <li key={p.id}>
                <Link
                  to={`/productos/${p.id}`}
                  className="flex items-center justify-between gap-4 rounded-control px-3 py-3 hover:bg-canvas"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{p.name}</span>
                    <span className="num text-xs text-ink-muted">{p.sku}</span>
                  </span>
                  <span className="shrink-0 text-right text-sm">
                    <span className={`num font-medium ${p.stock === 0 ? 'text-danger-700' : 'text-warn-800'}`}>
                      {p.stock}
                    </span>
                    <span className="text-ink-muted"> / mín. {p.minStock}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Metric({
  label,
  value,
  note,
  highlight = false,
}: {
  label: string;
  value: string;
  note: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-card border bg-surface p-4 ${highlight ? 'border-brand-600/40 bg-brand-50' : 'border-line'}`}
    >
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="num mt-1 truncate text-xl font-medium sm:text-2xl">{value}</dd>
      <dd className="mt-1 text-xs text-ink-muted">{note}</dd>
    </div>
  );
}

/** Barras en SVG con una tabla equivalente para lectores de pantalla. */
function SalesChart({ days }: { days: DashboardSummary['salesLast7Days'] }) {
  const max = Math.max(...days.map((d) => Number(d.total)), 1);
  return (
    <figure>
      <div className="flex h-48 items-end gap-2 sm:gap-3" aria-hidden="true">
        {days.map((d) => {
          const value = Number(d.total);
          const height = value === 0 ? 2 : Math.max(6, (value / max) * 100);
          return (
            <div key={d.day} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
              <div
                title={formatMoney(d.total)}
                className={`w-full max-w-12 rounded-t-[0.25rem] ${value === 0 ? 'bg-line' : 'bg-brand-600'}`}
                style={{ height: `${height}%` }}
              />
              <span className="text-xs text-ink-muted capitalize">{formatDay(d.day)}</span>
            </div>
          );
        })}
      </div>
      <figcaption className="sr-only">Ventas por día de la última semana</figcaption>
      <table className="sr-only">
        <thead>
          <tr>
            <th scope="col">Día</th>
            <th scope="col">Ventas</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.day}>
              <td>{formatDay(d.day)}</td>
              <td>{formatMoney(d.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
