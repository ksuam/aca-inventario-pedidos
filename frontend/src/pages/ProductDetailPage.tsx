import { zodResolver } from '@hookform/resolvers/zod';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router';
import { z } from 'zod';
import { productsApi, stockApi } from '../api/endpoints';
import type { StockMovement } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Badge, StockBadge } from '../components/ui/Badge';
import { Button, ButtonLink } from '../components/ui/Button';
import { DataTable } from '../components/ui/DataTable';
import type { Column } from '../components/ui/DataTable';
import { ConfirmDialog, Dialog } from '../components/ui/Dialog';
import { controlClass, Field } from '../components/ui/Field';
import { Card, PageHeader } from '../components/ui/Layout';
import { Pagination } from '../components/ui/ListControls';
import { EmptyState, ErrorState, LoadingState, errorMessage } from '../components/ui/States';
import { useToast } from '../components/ui/Toast';
import { formatDateTime, formatMoney, MOVEMENT_LABEL } from '../lib/format';
import { applyServerErrors } from '../lib/hooks';

const movementColumns: Column<StockMovement>[] = [
  { header: 'Fecha', primary: true, cell: (m) => formatDateTime(m.createdAt) },
  {
    header: 'Tipo',
    cell: (m) => (
      <Badge tone={m.type === 'ENTRADA' ? 'ok' : m.type === 'SALIDA' ? 'brand' : 'info'}>
        {MOVEMENT_LABEL[m.type]}
      </Badge>
    ),
  },
  {
    header: 'Cantidad',
    className: 'text-right',
    cell: (m) => {
      const sign = m.type === 'SALIDA' ? -m.quantity : m.quantity;
      return <span className="num font-medium">{sign > 0 ? `+${sign}` : sign}</span>;
    },
  },
  {
    header: 'Motivo',
    cell: (m) =>
      m.orderId ? (
        <Link to={`/pedidos/${m.orderId}`} className="text-brand-700 hover:underline">{m.reason}</Link>
      ) : (
        m.reason
      ),
  },
  { header: 'Usuario', cell: (m) => m.user.name, hideOnMobile: true },
];

export function ProductDetailPage() {
  const productId = Number(useParams().id);
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [movementOpen, setMovementOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const product = useQuery({ queryKey: ['product', productId], queryFn: () => productsApi.get(productId) });
  const movements = useQuery({
    queryKey: ['movements', productId, page],
    queryFn: () => stockApi.list({ productId, page, pageSize: 10 }),
    placeholderData: keepPreviousData,
  });

  const remove = useMutation({
    mutationFn: () => productsApi.remove(productId),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['product', productId] });
      toast.success(result.message);
      setDeleteOpen(false);
      if (result.action === 'deleted') navigate('/productos');
    },
    onError: (error) => {
      setDeleteOpen(false);
      toast.error(errorMessage(error));
    },
  });

  if (product.isPending) return <LoadingState />;
  if (product.isError) return <ErrorState error={product.error} onRetry={() => product.refetch()} />;
  const p = product.data;

  return (
    <>
      <PageHeader
        back={{ to: '/productos', label: 'Productos' }}
        title={p.name}
        description={<span className="num">{p.sku}</span>}
        actions={
          isAdmin && (
            <>
              <Button variant="secondary" onClick={() => setMovementOpen(true)}>Registrar movimiento</Button>
              <ButtonLink variant="secondary" to={`/productos/${p.id}/editar`}>Editar</ButtonLink>
              {p.active && (
                <Button variant="danger" onClick={() => setDeleteOpen(true)}>Eliminar</Button>
              )}
            </>
          )
        }
      />

      <div className="flex flex-col gap-6">
        <Card>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-5">
            <Info label="Stock">
              <span className="flex items-center gap-2">
                <span className="num text-2xl font-medium">{p.stock}</span>
                <StockBadge stock={p.stock} minStock={p.minStock} />
              </span>
            </Info>
            <Info label="Stock mínimo"><span className="num">{p.minStock}</span></Info>
            <Info label="Precio"><span className="num">{formatMoney(p.price)}</span></Info>
            <Info label="Categoría">{p.category.name}</Info>
            <Info label="Estado">{p.active ? <Badge tone="ok">Activo</Badge> : <Badge>Inactivo</Badge>}</Info>
          </dl>
        </Card>

        <Card title="Movimientos de stock" bodyClassName="">
          {movements.isPending && <LoadingState />}
          {movements.isError && <ErrorState error={movements.error} onRetry={() => movements.refetch()} />}
          {movements.data && movements.data.data.length === 0 && (
            <EmptyState title="Sin movimientos" description="Este producto aún no tiene entradas ni salidas." />
          )}
          {movements.data && movements.data.data.length > 0 && (
            <>
              <DataTable caption="Movimientos de stock" columns={movementColumns} rows={movements.data.data} rowKey={(m) => m.id} />
              <Pagination {...movements.data.meta} onPage={setPage} />
            </>
          )}
        </Card>
      </div>

      {isAdmin && (
        <MovementDialog
          open={movementOpen}
          onClose={() => setMovementOpen(false)}
          productId={p.id}
          stock={p.stock}
        />
      )}
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Eliminar producto"
        message="Si el producto tiene pedidos o movimientos, se desactivará para conservar el historial; si no, se eliminará."
        confirmLabel="Eliminar"
        danger
        loading={remove.isPending}
        onConfirm={() => remove.mutate()}
      />
    </>
  );
}

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="mb-1 text-sm text-ink-muted">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}

const movementSchema = z
  .object({
    type: z.enum(['ENTRADA', 'SALIDA', 'AJUSTE']),
    quantity: z.coerce.number<string>().int('Debe ser un número entero').refine((n) => n !== 0, 'No puede ser cero'),
    reason: z.string().trim().min(1, 'Escribe el motivo').max(200, 'Máximo 200 caracteres'),
  })
  .refine((v) => v.type === 'AJUSTE' || v.quantity > 0, {
    path: ['quantity'],
    message: 'En entradas y salidas la cantidad debe ser positiva',
  });
type MovementInput = z.input<typeof movementSchema>;
type MovementOutput = z.output<typeof movementSchema>;

function MovementDialog({
  open,
  onClose,
  productId,
  stock,
}: {
  open: boolean;
  onClose: () => void;
  productId: number;
  stock: number;
}) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    control,
    formState: { errors },
  } = useForm<MovementInput, unknown, MovementOutput>({
    resolver: zodResolver(movementSchema),
    defaultValues: { type: 'ENTRADA', quantity: '', reason: '' },
  });
  const type = useWatch({ control, name: 'type' });

  const close = () => {
    reset();
    onClose();
  };

  const save = useMutation({
    mutationFn: (data: MovementOutput) => stockApi.create({ productId, ...data }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['product', productId] });
      queryClient.invalidateQueries({ queryKey: ['movements', productId] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(`Movimiento registrado. Stock actual: ${result.stock}`);
      close();
    },
    onError: (error) => {
      if (!applyServerErrors(error, setError, ['type', 'quantity', 'reason'])) {
        setError('root', { message: errorMessage(error) });
      }
    },
  });

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Registrar movimiento"
      footer={
        <>
          <Button variant="secondary" onClick={close}>Cancelar</Button>
          <Button type="submit" form="movement-form" loading={save.isPending}>Registrar</Button>
        </>
      }
    >
      <form id="movement-form" noValidate onSubmit={handleSubmit((d) => save.mutate(d))} className="flex flex-col gap-4">
        <p className="text-sm text-ink-muted">
          Stock actual: <span className="num font-medium text-ink">{stock}</span>
        </p>
        <Field label="Tipo" error={errors.type?.message} required>
          <select className={controlClass} {...register('type')}>
            <option value="ENTRADA">Entrada (suma al stock)</option>
            <option value="SALIDA">Salida (resta del stock)</option>
            <option value="AJUSTE">Ajuste (corrección con signo)</option>
          </select>
        </Field>
        <Field
          label="Cantidad"
          error={errors.quantity?.message}
          hint={type === 'AJUSTE' ? 'Usa un número negativo para restar, por ejemplo -2' : undefined}
          required
        >
          <input type="number" step={1} className={`${controlClass} num`} {...register('quantity')} />
        </Field>
        <Field label="Motivo" error={errors.reason?.message} required>
          <input className={controlClass} placeholder="Compra a proveedor, conteo físico…" {...register('reason')} />
        </Field>
        {errors.root && (
          <p role="alert" className="rounded-control bg-danger-50 px-3 py-2 text-sm text-danger-700">
            {errors.root.message}
          </p>
        )}
      </form>
    </Dialog>
  );
}
