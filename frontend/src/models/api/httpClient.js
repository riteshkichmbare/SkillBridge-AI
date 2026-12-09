// Low-level HTTP client. Calls go to /api/*, which Vite passes on to the Express backend.
// The login is kept in an HttpOnly cookie that the browser sends by itself.
export async function http(method, path, body) {
  const isForm = body instanceof FormData;
  const res = await fetch('/api' + path, {
    method,
    headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
    body: body && !isForm ? JSON.stringify(body) : body,
  });
  const data = await res.json().catch(() => null);
  // Our routes reply with `detail`, Better Auth's (2FA, Google and GitHub) with `message`.
  if (!res.ok) throw new Error(data?.detail || data?.message || 'The server is not available. Try again.');
  return data;
}
