const KEY = 'gc_token';
let memory = null;
export const getToken = () => { try { return localStorage.getItem(KEY) || memory; } catch { return memory; } };
export const setToken = (t) => {
  memory = t;
  try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
};

let onUnauthorised = () => {};
export const setUnauthorisedHandler = (fn) => { onUnauthorised = fn; };

export async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const form = body instanceof FormData;
  if (body !== undefined && !form) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers, body: body === undefined ? undefined : form ? body : JSON.stringify(body) });
  } catch { throw new Error('Cannot reach the server. Check your connection and try again.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorised();
    const detail = data.errors?.map((e) => e.message).join('. ');
    throw new Error(detail || data.message || `Request failed (${res.status}). Is the backend running?`);
  }
  return data;
}
