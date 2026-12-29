const base = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
export const publicDemo = import.meta.env.VITE_PUBLIC_DEMO === 'true';

export async function request(path, body) {
  const post = body !== undefined;
  const res = await fetch(base + path, {
    method: post ? 'POST' : 'GET',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: post ? { 'Content-Type': 'application/json' } : {},
    ...(post ? { body: JSON.stringify(body) } : {}),
  });
  if (!res.ok) throw Object.assign(new Error('Request failed'), { status: res.status });
  return res.json();
}
