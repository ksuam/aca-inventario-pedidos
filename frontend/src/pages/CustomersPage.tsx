import { zodResolver } from '@hookform/resolvers/zod';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { customersApi } from '../api/endpoints';
import type { Customer } from '../api/types';
import { Button } from '../components/ui/Button';
import { DataTable } from '../components/ui/DataTable';
import type { Column } from '../components/ui/DataTable';
import { ConfirmDialog, Dialog } from '../components/ui/Dialog';
import { controlClass, Field } from '../components/ui/Field';
import { Card, PageHeader } from '../components/ui/Layout';
import { Pagination, SearchBar } from '../components/ui/ListControls';
import { EmptyState, ErrorState, LoadingState, errorMessage } from '../components/ui/States';
import { useToast } from '../components/ui/Toast';
import { applyServerErrors, useListParams } from '../lib/hooks';

const schema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(120, 'Máximo 120 caracteres'),
  document: z
    .string()
    .trim()
    .regex(/^[0-9A-Za-z-]{5,30}$/, 'Entre 5 y 30 caracteres: números, letras o guion'),
  phone: z
    .string()
    .trim()
    .refine((v) => v === '' || /^[0-9+ -]{7,20}$/.test(v), 'Teléfono no válido (7 a 20 dígitos)'),
  email: z
    .string()
    .trim()
    .refine((v) => v === '' || z.email().safeParse(v).success, 'El correo no es válido'),
});
type CustomerForm = z.infer<typeof schema>;
const FIELDS = ['name', 'document', 'phone', 'email'] as const;

export function CustomersPage() {
  const list = useListParams();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Customer | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Customer | null>(null);

  const query = useQuery({
    queryKey: ['customers', list.page, list.search],
    queryFn: () => customersApi.list({ page: list.page, search: list.search }),
    placeholderData: keepPreviousData,
  });

  const remove = useMutation({
    mutationFn: (id: number) => customersApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      toast.success('Cliente eliminado');
    },
    onError: (error) => toast.error(errorMessage(error)),
    onSettled: () => setDeleting(null),
  });

  const columns: Column<Customer>[] = [
    { header: 'Nombre', primary: true, cell: (c) => <span className="font-medium">{c.name}</span> },
    { header: 'Documento', cell: (c) => <span className="num">{c.document}</span> },
    { header: 'Teléfono', cell: (c) => c.phone ?? '—' },
    { header: 'Correo', hideOnMobile: true, cell: (c) => c.email ?? '—' },
    {
      header: 'Acciones',
      className: 'text-right',
      cell: (c) => (
        <span className="inline-flex gap-1">
          <Button variant="ghost" size="sm" onClick={() => setEditing(c)} aria-label={`Editar ${c.name}`}>
            Editar
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setDeleting(c)} aria-label={`Eliminar ${c.name}`}>
            Eliminar
          </Button>
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Clientes"
        description="Personas y empresas que hacen pedidos."
        actions={<Button onClick={() => setEditing('new')}>Nuevo cliente</Button>}
      />
      <Card bodyClassName="">
        <SearchBar label="Buscar clientes" placeholder="Buscar por nombre o documento" value={list.search} onChange={list.setSearch} />
        {query.isPending && <LoadingState />}
        {query.isError && <ErrorState error={query.error} onRetry={() => query.refetch()} />}
        {query.data && query.data.data.length === 0 && (
          <EmptyState
            title={list.search ? 'Ningún cliente coincide' : 'Aún no hay clientes'}
            action={!list.search && <Button onClick={() => setEditing('new')}>Registrar el primero</Button>}
          />
        )}
        {query.data && query.data.data.length > 0 && (
          <>
            <DataTable caption="Clientes" columns={columns} rows={query.data.data} rowKey={(c) => c.id} />
            <Pagination {...query.data.meta} onPage={list.setPage} />
          </>
        )}
      </Card>

      <CustomerDialog customer={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Eliminar cliente"
        message={<>¿Eliminar a <strong className="text-ink">{deleting?.name}</strong>? Solo se puede si no tiene pedidos.</>}
        confirmLabel="Eliminar"
        danger
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </>
  );
}

function CustomerDialog({ customer, onClose }: { customer: Customer | 'new' | null; onClose: () => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const isNew = customer === 'new';
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<CustomerForm>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (customer === 'new') reset({ name: '', document: '', phone: '', email: '' });
    else if (customer)
      reset({ name: customer.name, document: customer.document, phone: customer.phone ?? '', email: customer.email ?? '' });
  }, [customer, reset]);

  const save = useMutation({
    mutationFn: (data: CustomerForm) =>
      isNew ? customersApi.create(data) : customersApi.update((customer as Customer).id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      toast.success(isNew ? 'Cliente registrado' : 'Cliente actualizado');
      onClose();
    },
    onError: (error) => {
      // 409 por documento repetido: se muestra junto al documento.
      if (!applyServerErrors(error, setError, FIELDS)) setError('document', { message: errorMessage(error) });
    },
  });

  return (
    <Dialog
      open={customer !== null}
      onClose={onClose}
      title={isNew ? 'Nuevo cliente' : 'Editar cliente'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" form="customer-form" loading={save.isPending}>Guardar</Button>
        </>
      }
    >
      <form id="customer-form" noValidate onSubmit={handleSubmit((d) => save.mutate(d))} className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre o razón social" error={errors.name?.message} required className="sm:col-span-2">
          <input className={controlClass} autoComplete="off" {...register('name')} />
        </Field>
        <Field label="Documento (cédula o NIT)" error={errors.document?.message} required>
          <input className={`${controlClass} num`} autoComplete="off" {...register('document')} />
        </Field>
        <Field label="Teléfono" error={errors.phone?.message}>
          <input type="tel" className={controlClass} autoComplete="off" {...register('phone')} />
        </Field>
        <Field label="Correo" error={errors.email?.message} className="sm:col-span-2">
          <input type="email" className={controlClass} autoComplete="off" {...register('email')} />
        </Field>
      </form>
    </Dialog>
  );
}
