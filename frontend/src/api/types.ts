// Tipos de las respuestas de la API. El dinero llega como texto ("25900.5") para no perder precisión.

export type Role = 'ADMIN' | 'VENDEDOR';
export type OrderStatus = 'PENDIENTE' | 'CONFIRMADO' | 'ENTREGADO' | 'CANCELADO';
export type MovementType = 'ENTRADA' | 'SALIDA' | 'AJUSTE';

export interface User {
  id: number;
  email: string;
  name: string;
  role: Role;
}

export interface Paginated<T> {
  data: T[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface Category {
  id: number;
  name: string;
  description: string | null;
  _count?: { products: number };
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  price: string;
  stock: number;
  minStock: number;
  active: boolean;
  categoryId: number;
  category: { id: number; name: string };
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: number;
  name: string;
  document: string;
  phone: string | null;
  email: string | null;
  _count?: { orders: number };
}

export interface OrderItem {
  id: number;
  productId: number;
  quantity: number;
  unitPrice: string;
  product: { id: number; sku: string; name: string; stock: number };
}

export interface OrderSummary {
  id: number;
  status: OrderStatus;
  total: string;
  createdAt: string;
  customer: { id: number; name: string };
  user: { id: number; name: string };
  _count: { items: number };
}

export interface Order {
  id: number;
  status: OrderStatus;
  total: string;
  createdAt: string;
  updatedAt: string;
  customer: { id: number; name: string; document: string };
  user: { id: number; name: string };
  items: OrderItem[];
}

export interface StockMovement {
  id: number;
  type: MovementType;
  quantity: number;
  reason: string;
  orderId: number | null;
  createdAt: string;
  product: { id: number; sku: string; name: string };
  user: { id: number; name: string };
}

export interface DashboardSummary {
  sales: { total: string; orders: number };
  ordersByStatus: Record<OrderStatus, number>;
  lowStock: {
    count: number;
    items: { id: number; sku: string; name: string; stock: number; minStock: number }[];
  };
  totals: { activeProducts: number; customers: number };
  salesLast7Days: { day: string; total: string }[];
}
