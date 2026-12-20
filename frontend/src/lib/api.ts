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
  const wasSignedIn = Boolean(getToken());
  if (token) localStorage.setItem('klip_token', token);
  else localStorage.removeItem('klip_token');
  // Signing in or out starts clean. A new token for the same person (password change) keeps what is shown.
  if (!token || !wasSignedIn) forget();
  window.dispatchEvent(new Event('klip-auth'));
}

// What the server last said, per address. Pages show it at once and refresh it in the background.
const answers = new Map<string, unknown>();
const waiting = new Map<string, Promise<unknown>>();
const listeners = new Set<() => void>();
// Only these two are kept on the phone, so the app opens already knowing who you are.
// Deals and money are never stored there.
const KEPT = ['/auth/me', '/site'];

export function subscribeAnswers(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function peek<T>(path: string): T | undefined {
  if (!answers.has(path) && typeof window !== 'undefined' && KEPT.includes(path)) {
    try {
      const raw = localStorage.getItem('klip_kept' + path);
      if (raw) answers.set(path, JSON.parse(raw));
    } catch {
      // unreadable: fetch it again
    }
  }
  return answers.get(path) as T | undefined;
}

/** Stores an answer, for example the new state of a deal after an action. */
export function remember(path: string, data: unknown) {
  answers.set(path, data);
  if (KEPT.includes(path)) {
    try {
      localStorage.setItem('klip_kept' + path, JSON.stringify(data));
    } catch {
      // storage full or blocked: fine
    }
  }
  listeners.forEach((listener) => listener());
}

function forget() {
  answers.clear();
  waiting.clear();
  try {
    KEPT.forEach((path) => localStorage.removeItem('klip_kept' + path));
  } catch {
    // ignore
  }
  listeners.forEach((listener) => listener());
}

/** Asks the server. The same question asked twice at once is sent once. */
export function api<T>(path: string, body?: unknown): Promise<T> {
  if (body !== undefined) return send<T>(path, body);
  const key = `${getToken()}|${path}`;
  const running = waiting.get(key);
  if (running) return running as Promise<T>;
  const request = send<T>(path)
    .then((data) => {
      remember(path, data);
      return data;
    })
    .finally(() => waiting.delete(key));
  waiting.set(key, request);
  return request;
}

async function send<T>(path: string, body?: unknown): Promise<T> {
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
