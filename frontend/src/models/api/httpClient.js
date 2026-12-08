// Low-level HTTP client. Calls go to /api/*, which Vite proxies to FastAPI.
let token = sessionStorage.getItem('token') || '';
export const setToken = t => { token = t; t ? sessionStorage.setItem('token', t) : sessionStorage.removeItem('token'); };
export const getToken = () => token;

export async function http(method, path, body) {
  const isForm = body instanceof FormData;
  const res = await fetch('/api' + path, {
    method,
    headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && !isForm && { 'Content-Type': 'application/json' }) },
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });
  if (res.status === 429) throw new Error('You have reached today\u2019s AI request limit. Try again tomorrow.');
  if (!res.ok) { let m = 'Request failed'; try { m = (await res.json()).detail || m; } catch {} throw new Error(m); }
  return res.status === 204 ? null : res.json();
}
