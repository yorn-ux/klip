const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000').replace(/\/$/, '');

export interface User {
  email: string;
  name: string;
  is_admin: boolean;
  two_step: boolean;
  admin_needs_two_step: boolean;
}

export interface Deal {
  id: number;
  title: string;
  terms: string;
  status: string;
  amount: number;
  fee: number;
  seller_gets: number;
  buyer_email: string;
  seller_email: string;
  my_role: 'buyer' | 'seller' | 'admin';
  created_by_me: boolean;
  dispute_reason: string | null;
  auto_release_at?: string;
  files?: { id: number; by: string; at: string }[];
  payouts_on?: boolean;
  payout?: { status: string; detail: string | null; amount: number; kind: string; phone: string } | null;
  buyer_phone?: string | null;
  seller_phone?: string | null;
  extra_payments?: string[];
  history?: { actor: string; note: string; at: string }[];
}

export const STATUS_LABELS: Record<string, string> = {
  pending: 'Waiting for acceptance',
  accepted: 'Waiting for payment',
  funded: 'Klip is holding the money',
  delivered: 'Delivered, waiting for buyer',
  disputed: 'In dispute',
  release_due: 'Payment to seller on the way',
  released: 'Seller paid',
  refund_due: 'Refund on the way',
  refunded: 'Buyer refunded',
  cancelled: 'Cancelled',
};

export const money = (amount: number) => `KES ${amount.toLocaleString('en-KE')}`;

/** Fetches a protected file (a photo) and returns an address the page can show. */
export async function apiFile(path: string): Promise<string> {
  const response = await fetch(`${API_URL}/api/v1${path}`, { headers: { Authorization: `Bearer ${getToken()}` } });
  if (!response.ok) throw new Error('Could not load the photo.');
  return URL.createObjectURL(await response.blob());
}

export function getToken() {
  return typeof window === 'undefined' ? null : localStorage.getItem('klip_token');
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem('klip_token', token);
  else localStorage.removeItem('klip_token');
  window.dispatchEvent(new Event('klip-auth'));
}

export async function api<T>(path: string, body?: unknown): Promise<T> {
  const token = getToken();
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/v1${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error('Cannot reach the server. Wait a moment and try again.');
  }

  const data = await response.json().catch(() => ({}));
  if (response.ok) return data as T;

  // The session ended: go to sign in once, with nothing left behind
  if (response.status === 401 && token && !path.startsWith('/auth/login')) {
    setToken(null);
    window.location.assign('/login');
  }
  const detail = Array.isArray(data.detail) ? data.detail[0]?.msg : data.detail;
  throw new Error(detail || 'Something went wrong');
}
