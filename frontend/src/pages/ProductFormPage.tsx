import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, useParams } from 'react-router';
import { z } from 'zod';
import { allPages, categoriesApi, productsApi } from '../api/endpoints';
import { Button, ButtonLink } from '../components/ui/Button';
import { controlClass, Field } from '../components/ui/Field';
import { Card, PageHeader } from '../components/ui/Layout';
import { ErrorState, LoadingState, errorMessage } from '../components/ui/States';
import { useToast } from '../components/ui/Toast';
import { applyServerErrors } from '../lib/hooks';

// Las mismas reglas que valida la API, para avisar antes de enviar.
const schema = z.object({
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{3,40}$/, 'De 3 a 40 caracteres: letras, números o guion'),
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(120, 'Máximo 120 caracteres'),
  price: z
    .string()
    .trim()
    .regex(/^\d{1,10}(\.\d{1,2})?$/, 'Número positivo con máximo 2 decimales (usa punto)'),
  minStock: z.coerce.number<string>().int('Debe ser un número entero').min(0, 'No puede ser negativo'),
  categoryId: z.coerce.number<string>().int().min(1, 'Selecciona una categoría'),
  active: z.boolean(),
  initialStock: z.coerce
    .number<string>()
    .int('Debe ser un número entero')
    .min(0, 'No puede ser negativo'),
});
type FormInput = z.input<typeof schema>;
type FormOutput = z.output<typeof schema>;
const FIELDS = ['sku', 'name', 'price', 'minStock', 'categoryId', 'active', 'initialStock'] as const;

export function ProductFormPage() {
  const { id } = useParams();
  const editing = id !== undefined;
  const productId = Number(id);
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();

  const categories = useQuery({
    queryKey: ['categories', 'all'],
    queryFn: () => allPages((q) => categoriesApi.list(q)),
  });
  const product = useQuery({
    queryKey: ['product', productId],
    queryFn: () => productsApi.get(productId),
    enabled: editing,
  });

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(schema),
    defaultValues: { sku: '', name: '', price: '', minStock: '0', categoryId: '', active: true, initialStock: '0' },
  });

  useEffect(() => {
    if (product.data) {
      const p = product.data;
      reset({
        sku: p.sku,
        name: p.name,
        price: p.price,
        minStock: String(p.minStock),
        categoryId: String(p.categoryId),
        active: p.active,
        initialStock: '0',
      });
    }
  }, [product.data, reset]);

  const save = useMutation({
    mutationFn: ({ initialStock, ...data }: FormOutput) =>
      editing ? productsApi.update(productId, data) : productsApi.create({ ...data, initialStock }),
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['product', saved.id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(editing ? 'Producto actualizado' : 'Producto creado');
      navigate(`/productos/${saved.id}`);
    },
    onError: (error) => {
      if (!applyServerErrors(error, setError, FIELDS)) toast.error(errorMessage(error));
    },
  });

  if (editing && product.isPending) return <LoadingState />;
  if (editing && product.isError) return <ErrorState error={product.error} onRetry={() => product.refetch()} />;

  return (
    <>
      <PageHeader
        title={editing ? 'Editar producto' : 'Nuevo producto'}
        back={editing ? { to: `/productos/${productId}`, label: 'Volver al producto' } : { to: '/productos', label: 'Productos' }}
      />
      <Card className="max-w-3xl">
        <form noValidate onSubmit={handleSubmit((data) => save.mutate(data))} className="grid gap-5 sm:grid-cols-2">
          <Field label="SKU" error={errors.sku?.message} hint="Código único, por ejemplo HM-005" required>
            <input className={`${controlClass} num uppercase`} autoComplete="off" {...register('sku')} />
          </Field>
          <Field label="Categoría" error={errors.categoryId?.message} required>
            <select className={controlClass} {...register('categoryId')} disabled={categories.isPending}>
              <option value="">{categories.isPending ? 'Cargando…' : 'Selecciona una categoría'}</option>
              {categories.data?.data.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Nombre" error={errors.name?.message} required className="sm:col-span-2">
            <input className={controlClass} {...register('name')} />
          </Field>
          <Field label="Precio de venta (COP)" error={errors.price?.message} hint="Ejemplo: 25900 o 25900.50" required>
            <input className={`${controlClass} num`} inputMode="decimal" {...register('price')} />
          </Field>
          <Field label="Stock mínimo" error={errors.minStock?.message} hint="Por debajo de este valor se avisa reponer" required>
            <input type="number" min={0} step={1} className={`${controlClass} num`} {...register('minStock')} />
          </Field>
          {!editing && (
            <Field
              label="Stock inicial"
              error={errors.initialStock?.message}
              hint="Se registra como un movimiento de entrada. Después, el stock solo cambia con movimientos y pedidos."
            >
              <input type="number" min={0} step={1} className={`${controlClass} num`} {...register('initialStock')} />
            </Field>
          )}
          {editing && (
            <div className="rounded-control border border-line bg-canvas p-3 text-sm text-ink-muted">
              Stock actual: <span className="num font-medium text-ink">{product.data?.stock}</span>. Para
              cambiarlo registra un movimiento desde el detalle del producto.
            </div>
          )}
          <label className="flex items-center gap-2 self-end text-sm sm:col-span-2">
            <input type="checkbox" className="size-4 accent-brand-600" {...register('active')} />
            Producto activo (se puede agregar a pedidos)
          </label>

          <div className="flex flex-col-reverse gap-2 border-t border-line pt-5 sm:col-span-2 sm:flex-row sm:justify-end">
            <ButtonLink variant="secondary" to={editing ? `/productos/${productId}` : '/productos'}>
              Cancelar
            </ButtonLink>
            <Button type="submit" loading={save.isPending}>
              {editing ? 'Guardar cambios' : 'Crear producto'}
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}
