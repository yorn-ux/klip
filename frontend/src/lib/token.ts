// Token helper: store access token with expiry and provide safe getters
const SESSION_KEYS = [
  'access_token',
  'auth_token',
  'access_token_exp',
  'user_role',
  'user_email',
  'user_name',
  'user_operator_id',
  'klip_user',
];

// Cookies are read by proxy.ts, so they must always match localStorage
function setCookie(name: string, value: string, maxAgeSeconds: number) {
  document.cookie = `${name}=${value}; path=/; max-age=${Math.floor(maxAgeSeconds)}; SameSite=Lax`;
}

export function setAccessToken(token: string, expiresInSeconds: number) {
  try {
    localStorage.setItem('access_token', token);
    localStorage.setItem('auth_token', token);
    const exp = Date.now() + expiresInSeconds * 1000;
    localStorage.setItem('access_token_exp', exp.toString());
    setCookie('access_token', token, expiresInSeconds);
  } catch (err) {
    console.error('Failed to set access token:', err);
  }
}

export interface SessionUser {
  role?: string;
  email?: string;
  full_name?: string;
  operator_id?: string;
}

// The one place a login session is created
export function saveSession(token: string, expiresInSeconds: number, user: SessionUser = {}) {
  clearAccessToken();
  setAccessToken(token, expiresInSeconds);
  const role = (user.role || 'influencer').toLowerCase();
  localStorage.setItem('user_role', role);
  localStorage.setItem('user_email', user.email || '');
  localStorage.setItem('user_name', user.full_name || '');
  localStorage.setItem('user_operator_id', user.operator_id || '');
  setCookie('user_role', role, expiresInSeconds);
}

// The one place a login session is destroyed
export function clearAccessToken() {
  try {
    SESSION_KEYS.forEach((key) => localStorage.removeItem(key));
    ['access_token', 'user_role', 'user_email'].forEach((name) => setCookie(name, '', 0));
  } catch (err) {
    console.error('Failed to clear access token:', err);
  }
}

export function getAccessToken(): string | null {
  try {
    const exp = localStorage.getItem('access_token_exp');
    if (exp) {
      const expNum = Number(exp);
      if (Number.isNaN(expNum) || Date.now() > expNum) {
        clearAccessToken();
        return null;
      }
    }

    return localStorage.getItem('access_token') || localStorage.getItem('auth_token');
  } catch (err) {
    console.error('Failed to read access token:', err);
    return null;
  }
}

export function accessTokenRemainingSeconds(): number {
  try {
    const exp = Number(localStorage.getItem('access_token_exp') || '0');
    if (!exp) return 0;
    const remaining = Math.floor((exp - Date.now()) / 1000);
    return remaining > 0 ? remaining : 0;
  } catch {
    return 0;
  }
}
