import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { useNavigate, useParams } from 'react-router';
import { z } from 'zod';
import { ApiError } from '../api/client';
import { allPages, customersApi, ordersApi, productsApi } from '../api/endpoints';
import type { Product } from '../api/types';
import { Button, ButtonLink } from '../components/ui/Button';
import { controlClass, Field } from '../components/ui/Field';
import { Card, PageHeader } from '../components/ui/Layout';
import { ErrorState, LoadingState, errorMessage } from '../components/ui/States';
import { useToast } from '../components/ui/Toast';
import { formatMoney } from '../lib/format';

const schema = z.object({
  customerId: z.string().min(1, 'Selecciona un cliente'),
  items: z
    .array(
      z.object({
        productId: z.string().min(1, 'Selecciona un producto'),
        quantity: z.coerce
          .number<string>()
          .int('Debe ser un número entero')
          .min(1, 'Mínimo 1')
          .max(10000, 'Máximo 10000'),
      }),
    )
    .min(1, 'Agrega al menos un producto')
    .refine((items) => new Set(items.map((i) => i.productId)).size === items.length, {
      message: 'Un producto no puede repetirse; ajusta la cantidad en una sola línea',
    }),
});
type FormInput = z.input<typeof schema>;
type FormOutput = z.output<typeof schema>;

export function OrderFormPage() {
  const { id } = useParams();
  const editing = id !== undefined;
  const orderId = Number(id);
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();

  const customers = useQuery({ queryKey: ['customers', 'all'], queryFn: () => allPages((q) => customersApi.list(q)) });
  const products = useQuery({
    queryKey: ['products', 'active-all'],
    queryFn: () => allPages((q) => productsApi.list({ ...q, active: 'true' })),
  });
  const order = useQuery({ queryKey: ['order', orderId], queryFn: () => ordersApi.get(orderId), enabled: editing });

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(schema),
    defaultValues: { customerId: '', items: [{ productId: '', quantity: '1' }] },
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  const items = useWatch({ control, name: 'items' });

  useEffect(() => {
    if (order.data) {
      reset({
        customerId: String(order.data.customer.id),
        items: order.data.items.map((i) => ({ productId: String(i.productId), quantity: String(i.quantity) })),
      });
    }
  }, [order.data, reset]);

  const byId = new Map<number, Product>(products.data?.data.map((p) => [p.id, p]) ?? []);
  // Total estimado solo para orientar: el servidor calcula el total definitivo con decimales exactos.
  const estimate = items.reduce((sum, item) => {
    const product = byId.get(Number(item.productId));
    const qty = Number(item.quantity);
    return product && Number.isInteger(qty) && qty > 0 ? sum + Number(product.price) * qty : sum;
  }, 0);

  const save = useMutation({
    mutationFn: (data: FormOutput) => {
      const body = {
        customerId: Number(data.customerId),
        items: data.items.map((i) => ({ productId: Number(i.productId), quantity: i.quantity })),
      };
      return editing ? ordersApi.update(orderId, body) : ordersApi.create(body);
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['order', saved.id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(editing ? 'Pedido actualizado' : `Pedido #${saved.id} creado como pendiente`);
      navigate(`/pedidos/${saved.id}`);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  if (customers.isPending || products.isPending || (editing && order.isPending)) return <LoadingState />;
  const loadError = customers.error ?? products.error ?? order.error;
  if (loadError) return <ErrorState error={loadError} />;
  if (editing && order.data && order.data.status !== 'PENDIENTE') {
    return (
      <ErrorState error={new ApiError(409, `Solo se puede editar un pedido pendiente. El pedido #${orderId} está ${order.data.status.toLowerCase()}.`)} />
    );
  }

  const productList = products.data?.data ?? [];
  // Si el pedido incluye un producto ya inactivo, se muestra igualmente en su línea.
  const orderProducts = order.data?.items.map((i) => i.product) ?? [];

  return (
    <>
      <PageHeader
        title={editing ? `Editar pedido #${orderId}` : 'Nuevo pedido'}
        description="El pedido se guarda como pendiente. El stock se descuenta al confirmarlo."
        back={editing ? { to: `/pedidos/${orderId}`, label: 'Volver al pedido' } : { to: '/pedidos', label: 'Pedidos' }}
      />
      <form noValidate onSubmit={handleSubmit((d) => save.mutate(d))} className="flex max-w-4xl flex-col gap-6">
        <Card title="Cliente">
          <Field label="Cliente" error={errors.customerId?.message} required className="max-w-md">
            <select className={controlClass} {...register('customerId')}>
              <option value="">Selecciona un cliente</option>
              {customers.data?.data.map((c) => (
                <option key={c.id} value={c.id}>{c.name} · {c.document}</option>
              ))}
            </select>
          </Field>
        </Card>

        <Card
          title="Productos"
          actions={
            <Button variant="secondary" size="sm" onClick={() => append({ productId: '', quantity: '1' })}>
              Agregar producto
            </Button>
          }
        >
          <ol className="flex flex-col gap-4">
            {fields.map((field, index) => {
              const product = byId.get(Number(items[index]?.productId));
              const qty = Number(items[index]?.quantity);
              return (
                <li
                  key={field.id}
                  className="grid gap-3 rounded-control border border-line p-3 sm:grid-cols-[1fr_7rem_9rem_auto] sm:items-start sm:border-0 sm:p-0"
                >
                  <Field label={`Producto ${index + 1}`} error={errors.items?.[index]?.productId?.message} required>
                    <select className={controlClass} {...register(`items.${index}.productId`)}>
                      <option value="">Selecciona un producto</option>
                      {[...productList, ...orderProducts.filter((p) => !byId.has(p.id))].map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.sku} · {p.name} (stock {p.stock})
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Cantidad" error={errors.items?.[index]?.quantity?.message} required>
                    <input type="number" min={1} step={1} className={`${controlClass} num`} {...register(`items.${index}.quantity`)} />
                  </Field>
                  <div className="text-sm sm:pt-7 sm:text-right">
                    <span className="text-ink-muted sm:hidden">Subtotal: </span>
                    <span className="num">
                      {product && qty > 0 ? formatMoney(Number(product.price) * qty) : '—'}
                    </span>
                    {product && qty > product.stock && (
                      <span className="mt-1 block text-xs text-warn-800">Supera el stock actual ({product.stock})</span>
                    )}
                  </div>
                  <div className="sm:pt-6">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => remove(index)}
                      disabled={fields.length === 1}
                      aria-label={`Quitar producto ${index + 1}`}
                    >
                      Quitar
                    </Button>
                  </div>
                </li>
              );
            })}
          </ol>
          {errors.items?.root?.message && (
            <p role="alert" className="mt-3 text-sm text-danger-700">{errors.items.root.message}</p>
          )}
          {errors.items?.message && <p role="alert" className="mt-3 text-sm text-danger-700">{errors.items.message}</p>}
        </Card>

        <div className="flex flex-col gap-4 rounded-card border border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
          <p>
            <span className="block text-sm text-ink-muted">Total estimado</span>
            <span className="num text-2xl font-medium">{formatMoney(estimate)}</span>
            <span className="block text-xs text-ink-muted">El total definitivo lo calcula el servidor con los precios vigentes.</span>
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <ButtonLink variant="secondary" to={editing ? `/pedidos/${orderId}` : '/pedidos'}>Cancelar</ButtonLink>
            <Button type="submit" loading={save.isPending}>{editing ? 'Guardar cambios' : 'Crear pedido'}</Button>
          </div>
        </div>
      </form>
    </>
  );
}
