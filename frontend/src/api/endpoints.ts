// Una función por endpoint: las páginas no escriben URLs.
import { api } from './client';
import type {
  Category,
  Customer,
  DashboardSummary,
  MovementType,
  Order,
  OrderStatus,
  OrderSummary,
  Paginated,
  Product,
  StockMovement,
  User,
} from './types';

export interface ListQuery {
  page?: number;
  pageSize?: number;
  search?: string;
}

/**
 * Trae todas las páginas de un listado (la API entrega máximo 100 por página).
 * Lo usan los selectores de formularios, que deben ofrecer todo el catálogo.
 */
export async function allPages<T>(
  fetchPage: (q: { page: number; pageSize: number }) => Promise<Paginated<T>>,
): Promise<Paginated<T>> {
  const first = await fetchPage({ page: 1, pageSize: 100 });
  const rest = await Promise.all(
    Array.from({ length: first.meta.totalPages - 1 }, (_, i) => fetchPage({ page: i + 2, pageSize: 100 })),
  );
  const data = [first, ...rest].flatMap((p) => p.data);
  return { data, meta: { ...first.meta, page: 1, pageSize: data.length, totalPages: 1 } };
}

export const authApi = {
  login: (email: string, password: string) =>
    api<{ accessToken: string; user: User }>('/auth/login', {
      method: 'POST',
      body: { email, password },
    }),
  me: () => api<User>('/auth/me'),
};

export const dashboardApi = {
  summary: () => api<DashboardSummary>('/dashboard/summary'),
};

export interface CategoryInput {
  name: string;
  description?: string;
}
export const categoriesApi = {
  list: (q: ListQuery) => api<Paginated<Category>>('/categories', { query: { ...q } }),
  create: (body: CategoryInput) => api<Category>('/categories', { method: 'POST', body }),
  update: (id: number, body: CategoryInput) =>
    api<Category>(`/categories/${id}`, { method: 'PATCH', body }),
  remove: (id: number) => api<{ id: number }>(`/categories/${id}`, { method: 'DELETE' }),
};

export interface ProductQuery extends ListQuery {
  categoryId?: number;
  active?: 'true' | 'false' | 'all';
  lowStock?: 'true';
}
export interface ProductInput {
  sku: string;
  name: string;
  price: string;
  minStock: number;
  categoryId: number;
  active: boolean;
  initialStock?: number;
}
export const productsApi = {
  list: (q: ProductQuery) => api<Paginated<Product>>('/products', { query: { ...q } }),
  get: (id: number) => api<Product>(`/products/${id}`),
  create: (body: ProductInput) => api<Product>('/products', { method: 'POST', body }),
  update: (id: number, body: Omit<ProductInput, 'initialStock'>) =>
    api<Product>(`/products/${id}`, { method: 'PATCH', body }),
  remove: (id: number) =>
    api<{ id: number; action: 'deleted' | 'deactivated'; message: string }>(`/products/${id}`, {
      method: 'DELETE',
    }),
};

export interface CustomerInput {
  name: string;
  document: string;
  phone?: string;
  email?: string;
}
export const customersApi = {
  list: (q: ListQuery) => api<Paginated<Customer>>('/customers', { query: { ...q } }),
  create: (body: CustomerInput) => api<Customer>('/customers', { method: 'POST', body }),
  update: (id: number, body: CustomerInput) =>
    api<Customer>(`/customers/${id}`, { method: 'PATCH', body }),
  remove: (id: number) => api<{ id: number }>(`/customers/${id}`, { method: 'DELETE' }),
};

export interface OrderQuery extends ListQuery {
  status?: OrderStatus;
}
export interface OrderInput {
  customerId: number;
  items: { productId: number; quantity: number }[];
}
export const ordersApi = {
  list: (q: OrderQuery) => api<Paginated<OrderSummary>>('/orders', { query: { ...q } }),
  get: (id: number) => api<Order>(`/orders/${id}`),
  create: (body: OrderInput) => api<Order>('/orders', { method: 'POST', body }),
  update: (id: number, body: OrderInput) => api<Order>(`/orders/${id}`, { method: 'PATCH', body }),
  remove: (id: number) => api<{ id: number }>(`/orders/${id}`, { method: 'DELETE' }),
  action: (id: number, action: 'confirm' | 'deliver' | 'cancel') =>
    api<Order>(`/orders/${id}/${action}`, { method: 'POST' }),
};

export interface MovementInput {
  productId: number;
  type: MovementType;
  quantity: number;
  reason: string;
}
export const stockApi = {
  list: (q: ListQuery & { productId?: number }) =>
    api<Paginated<StockMovement>>('/stock-movements', { query: { ...q } }),
  create: (body: MovementInput) =>
    api<{ id: number; stock: number }>('/stock-movements', { method: 'POST', body }),
};
