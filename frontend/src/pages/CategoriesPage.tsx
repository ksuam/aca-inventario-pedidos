import { zodResolver } from '@hookform/resolvers/zod';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { categoriesApi } from '../api/endpoints';
import type { Category } from '../api/types';
import { useAuth } from '../auth/AuthContext';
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
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(80, 'Máximo 80 caracteres'),
  description: z.string().trim().max(500, 'Máximo 500 caracteres'),
});
type CategoryForm = z.infer<typeof schema>;

export function CategoriesPage() {
  const { isAdmin } = useAuth();
  const list = useListParams();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Category | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);

  const query = useQuery({
    queryKey: ['categories', list.page, list.search],
    queryFn: () => categoriesApi.list({ page: list.page, search: list.search }),
    placeholderData: keepPreviousData,
  });

  const remove = useMutation({
    mutationFn: (id: number) => categoriesApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      toast.success('Categoría eliminada');
    },
    // 409 si tiene productos: el mensaje de la API explica cuántos.
    onError: (error) => toast.error(errorMessage(error)),
    onSettled: () => setDeleting(null),
  });

  const columns: Column<Category>[] = [
    { header: 'Nombre', primary: true, cell: (c) => <span className="font-medium">{c.name}</span> },
    {
      header: 'Descripción',
      hideOnMobile: true,
      cell: (c) => c.description || <span className="text-ink-muted">Sin descripción</span>,
    },
    { header: 'Productos', className: 'text-right', cell: (c) => <span className="num">{c._count?.products ?? 0}</span> },
    ...(isAdmin
      ? [
          {
            header: 'Acciones',
            className: 'text-right',
            cell: (c: Category) => (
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
        ]
      : []),
  ];

  return (
    <>
      <PageHeader
        title="Categorías"
        description="Agrupan los productos del catálogo."
        actions={isAdmin && <Button onClick={() => setEditing('new')}>Nueva categoría</Button>}
      />
      <Card bodyClassName="">
        <SearchBar label="Buscar categorías" placeholder="Buscar por nombre" value={list.search} onChange={list.setSearch} />
        {query.isPending && <LoadingState />}
        {query.isError && <ErrorState error={query.error} onRetry={() => query.refetch()} />}
        {query.data && query.data.data.length === 0 && (
          <EmptyState
            title={list.search ? 'Ninguna categoría coincide' : 'Aún no hay categorías'}
            action={!list.search && isAdmin && <Button onClick={() => setEditing('new')}>Crear la primera</Button>}
          />
        )}
        {query.data && query.data.data.length > 0 && (
          <>
            <DataTable caption="Categorías" columns={columns} rows={query.data.data} rowKey={(c) => c.id} />
            <Pagination {...query.data.meta} onPage={list.setPage} />
          </>
        )}
      </Card>

      <CategoryDialog category={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Eliminar categoría"
        message={<>¿Eliminar <strong className="text-ink">{deleting?.name}</strong>? Solo se puede si no tiene productos.</>}
        confirmLabel="Eliminar"
        danger
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </>
  );
}

function CategoryDialog({ category, onClose }: { category: Category | 'new' | null; onClose: () => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const isNew = category === 'new';
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<CategoryForm>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (category === 'new') reset({ name: '', description: '' });
    else if (category) reset({ name: category.name, description: category.description ?? '' });
  }, [category, reset]);

  const save = useMutation({
    mutationFn: (data: CategoryForm) =>
      isNew ? categoriesApi.create(data) : categoriesApi.update((category as Category).id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      toast.success(isNew ? 'Categoría creada' : 'Categoría actualizada');
      onClose();
    },
    onError: (error) => {
      // 409 por nombre repetido: se muestra junto al campo nombre.
      if (!applyServerErrors(error, setError, ['name', 'description'])) {
        setError('name', { message: errorMessage(error) });
      }
    },
  });

  return (
    <Dialog
      open={category !== null}
      onClose={onClose}
      title={isNew ? 'Nueva categoría' : 'Editar categoría'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" form="category-form" loading={save.isPending}>Guardar</Button>
        </>
      }
    >
      <form id="category-form" noValidate onSubmit={handleSubmit((d) => save.mutate(d))} className="flex flex-col gap-4">
        <Field label="Nombre" error={errors.name?.message} required>
          <input className={controlClass} {...register('name')} />
        </Field>
        <Field label="Descripción" error={errors.description?.message}>
          <textarea rows={3} className={`${controlClass} h-auto py-2`} {...register('description')} />
        </Field>
      </form>
    </Dialog>
  );
}
