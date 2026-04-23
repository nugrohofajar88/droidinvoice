export type TabKey = 'dashboard' | 'invoices' | 'payments';

export type UserRole = {
  id: number;
  name: string;
};

export type AuthUser = {
  id: number;
  name: string;
  username?: string;
  email?: string;
  branch_id?: number | null;
  role_id?: number;
  role_name?: string;
  role?: UserRole;
};

export type LoginResponse = {
  token: string;
  user: AuthUser;
  menus?: unknown[];
  permissions?: Record<string, unknown>;
};

export type SessionData = {
  token: string;
  user: AuthUser;
};

export type PaginatedResponse<T> = {
  data: T[];
  current_page: number;
  last_page: number;
  total: number;
  per_page: number;
};

export type DashboardSummaryResponse = {
  stats: {
    total_invoice_bulan_ini: number;
    total_omzet_bulan_ini: number;
    total_piutang: number;
    produksi_berjalan: number;
    pelanggan_aktif: number;
    invoice_lunas: number;
    invoice_dp: number;
    invoice_belum_bayar: number;
  };
  revenue_chart?: {
    labels: string[];
    data: number[];
  };
  production_chart?: {
    pending: number;
    in_process: number;
    completed: number;
    cancelled: number;
  };
  recent_invoices?: Array<{
    id: number;
    number: string;
    customer: string;
    branch: string;
    grand_total: number;
    status: string;
    date: string;
  }>;
  top_customers?: Array<{
    id: number;
    name: string;
    branch: string;
    ranking_now: number;
    ranking_last: number;
    total_amount: number;
  }>;
  generated_at: string;
  cache_ttl_seconds?: number;
};

export type UserNotificationItem = {
  id: number;
  user_id: number;
  branch_id?: number | null;
  type: string;
  title: string;
  body: string;
  data?: Record<string, unknown> | null;
  read_at?: string | null;
  sent_at?: string | null;
  created_at: string;
  updated_at: string;
};

export type UnreadNotificationResponse = {
  unread_count: number;
};

export type InvoiceItem = {
  id: number;
  number: string;
  customer: string;
  branch: string;
  machine: string;
  grand_total: number;
  paid: number;
  remaining: number;
  status: string;
  payment_status?: 'paid' | 'partially_paid' | 'unpaid';
  payment_status_label?: string;
  is_overdue?: boolean;
  overdue_days?: number;
  overdue_label?: string | null;
  production_status: string;
  production_status_label: string;
  date: string;
  notes?: string | null;
};

export type PaymentFileItem = {
  id?: number;
  file_name?: string | null;
  file_path?: string | null;
  file_extension?: string | null;
  mime_type?: string | null;
};

export type PaymentItem = {
  id: number;
  invoice_id: number;
  invoice_number: string;
  customer_name?: string | null;
  amount: number;
  method: string;
  is_dp: boolean;
  date: string;
  user_id?: number | null;
  handled_by?: string | null;
  note?: string | null;
  files?: PaymentFileItem[];
};

export type InvoiceDetailItemFile = {
  id: number;
  file_name?: string | null;
  file_extension?: string | null;
  file_size?: number;
  mime_type?: string | null;
  uploaded_at?: string | null;
};

export type InvoiceDetailItem = {
  id: number;
  type: string;
  product_type: string;
  desc: string;
  qty: number;
  minutes?: number | null;
  price: number;
  discount: number;
  subtotal: number;
  component_id?: number | null;
  cost_type_id?: number | null;
  plate_variant_id?: number | null;
  cutting_price_id?: number | null;
  pricing_mode?: string | null;
  files?: InvoiceDetailItemFile[];
};

export type InvoiceDetail = {
  id: number;
  number: string;
  date: string;
  customer: string;
  branch: string;
  machine: string;
  petugas?: string | null;
  status: string;
  notes?: string | null;
  payment_status?: 'paid' | 'partially_paid' | 'unpaid';
  payment_status_label?: string;
  is_overdue?: boolean;
  overdue_days?: number;
  overdue_label?: string | null;
  production_status: string;
  production_status_label: string;
  subtotal: number;
  discount_pct: number;
  discount_amount: number;
  grand_total: number;
  paid: number;
  remaining: number;
  payments: PaymentItem[];
  items?: InvoiceDetailItem[];
};
