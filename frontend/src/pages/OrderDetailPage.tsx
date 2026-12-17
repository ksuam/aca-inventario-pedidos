import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ApiError } from '../api/client';
import { ordersApi } from '../api/endpoints';
import type { Order, OrderItem } from '../api/types';
import { StatusBadge } from '../components/ui/Badge';
import { Button, ButtonLink } from '../components/ui/Button';
import { DataTable } from '../components/ui/DataTable';
import type { Column } from '../components/ui/DataTable';
import { ConfirmDialog } from '../components/ui/Dialog';
import { Card, PageHeader } from '../components/ui/Layout';
import { ErrorState, LoadingState, errorMessage } from '../components/ui/States';
import { useToast } from '../components/ui/Toast';
import { formatDateTime, formatMoney } from '../lib/format';

type Action = 'confirm' | 'deliver' | 'cancel' | 'delete';

const ACTIONS: Record<Action, { title: string; label: string; message: string; danger?: boolean; done: string }> = {
  confirm: {
    title: 'Confirmar pedido',
    label: 'Confirmar',
    message: 'Se descontará el stock de cada producto. Si falta stock de alguno, no se cambiará nada.',
    done: 'Pedido confirmado y stock descontado',
  },
  deliver: {
    title: 'Marcar como entregado',
    label: 'Marcar entregado',
    message: 'El pedido quedará cerrado como entregado.',
    done: 'Pedido entregado',
  },
  cancel: {
    title: 'Cancelar pedido',
    label: 'Cancelar pedido',
    message: 'Si el pedido estaba confirmado, el stock se devolverá al inventario.',
    danger: true,
    done: 'Pedido cancelado',
  },
  delete: {
    title: 'Eliminar pedido',
    label: 'Eliminar',
    message: 'El pedido pendiente se eliminará definitivamente.',
    danger: true,
    done: 'Pedido eliminado',
  },
};

const itemColumns: Column<OrderItem>[] = [
  {
    header: 'Producto',
    primary: true,
    cell: (i) => (
      <Link to={`/productos/${i.product.id}`} className="hover:text-brand-700 hover:underline">
        <span className="font-medium">{i.product.name}</span>
        <span className="num block text-xs text-ink-muted">{i.product.sku}</span>
      </Link>
    ),
  },
  { header: 'Cantidad', className: 'text-right', cell: (i) => <span className="num">{i.quantity}</span> },
  { header: 'Precio unitario', className: 'text-right', cell: (i) => <span className="num">{formatMoney(i.unitPrice)}</span> },
  {
    header: 'Subtotal',
    className: 'text-right',
    cell: (i) => <span className="num font-medium">{formatMoney(Number(i.unitPrice) * i.quantity)}</span>,
  },
];

export function OrderDetailPage() {
  const orderId = Number(useParams().id);
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState<Action | null>(null);
  const [actionError, setActionError] = useState<ApiError | Error | null>(null);

  const order = useQuery({ queryKey: ['order', orderId], queryFn: () => ordersApi.get(orderId) });

  const run = useMutation({
    mutationFn: (action: Action) =>
      action === 'delete' ? ordersApi.remove(orderId) : ordersApi.action(orderId, action),
    onSuccess: (result, action) => {
      setActionError(null);
      toast.success(ACTIONS[action].done);
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['product'] });
      queryClient.invalidateQueries({ queryKey: ['movements'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      if (action === 'delete') navigate('/pedidos');
      else queryClient.setQueryData(['order', orderId], result as Order);
    },
    // 409 (stock insuficiente o transición no válida): se muestra arriba, sin cambios en el pedido.
    onError: (error) => {
      setActionError(error);
      queryClient.invalidateQueries({ queryKey: ['order', orderId] });
    },
    onSettled: () => setPending(null),
  });

  if (order.isPending) return <LoadingState />;
  if (order.isError) return <ErrorState error={order.error} onRetry={() => order.refetch()} />;
  const o = order.data;
  const open = (action: Action) => {
    setActionError(null);
    setPending(action);
  };

  return (
    <>
      <PageHeader
        back={{ to: '/pedidos', label: 'Pedidos' }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            Pedido <span className="num">#{o.id}</span> <StatusBadge status={o.status} />
          </span>
        }
        description={`Registrado el ${formatDateTime(o.createdAt)} por ${o.user.name}`}
        actions={
          <>
            {o.status === 'PENDIENTE' && (
              <>
                <Button onClick={() => open('confirm')}>Confirmar</Button>
                <ButtonLink variant="secondary" to={`/pedidos/${o.id}/editar`}>Editar</ButtonLink>
                <Button variant="danger" onClick={() => open('delete')}>Eliminar</Button>
              </>
            )}
            {o.status === 'CONFIRMADO' && <Button onClick={() => open('deliver')}>Marcar entregado</Button>}
            {(o.status === 'PENDIENTE' || o.status === 'CONFIRMADO') && (
              <Button variant="danger" onClick={() => open('cancel')}>Cancelar pedido</Button>
            )}
          </>
        }
      />

      {actionError && (
        <div role="alert" className="mb-6 rounded-card border border-danger-700/30 bg-danger-50 p-4 text-sm text-danger-700">
          <p className="font-medium">No se pudo completar la acción</p>
          <p className="mt-1">{errorMessage(actionError)}</p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <Card title="Productos" bodyClassName="">
          <DataTable caption={`Productos del pedido ${o.id}`} columns={itemColumns} rows={o.items} rowKey={(i) => i.id} />
          <div className="flex items-center justify-between border-t border-line px-5 py-4">
            <span className="font-medium">Total</span>
            <span className="num text-xl font-medium">{formatMoney(o.total)}</span>
          </div>
        </Card>
        <Card title="Cliente">
          <dl className="flex flex-col gap-3 text-sm">
            <div>
              <dt className="text-ink-muted">Nombre</dt>
              <dd className="font-medium">{o.customer.name}</dd>
            </div>
            <div>
              <dt className="text-ink-muted">Documento</dt>
              <dd className="num">{o.customer.document}</dd>
            </div>
            <div>
              <dt className="text-ink-muted">Vendedor</dt>
              <dd>{o.user.name}</dd>
            </div>
          </dl>
        </Card>
      </div>

      {pending && (
        <ConfirmDialog
          open
          onClose={() => setPending(null)}
          title={ACTIONS[pending].title}
          message={ACTIONS[pending].message}
          confirmLabel={ACTIONS[pending].label}
          danger={ACTIONS[pending].danger}
          loading={run.isPending}
          onConfirm={() => run.mutate(pending)}
        />
      )}
    </>
  );
}
