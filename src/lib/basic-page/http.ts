// Small helpers shared by the /api/basic-page/* routes.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from './env';

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

/** Reads a JSON body, refusing anything larger than `max` bytes. */
export async function readJson(request: Request, max = 4_300_000): Promise<Record<string, any> | null> {
  if (Number(request.headers.get('content-length') ?? 0) > max) return null;
  try {
    const raw = await request.text();
    if (raw.length > max) return null;
    const body = JSON.parse(raw);
    return body && typeof body === 'object' && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

/** Slows down one visitor hammering a route. Memory is per server instance, so
 *  this is a speed bump; the real ceiling is the spend limit on the API key. */
const hits = new Map<string, number[]>();
export function tooMany(route: string, ip: string, perHour: number) {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const key = `${route}:${ip}`;
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 3_600_000);
  recent.push(now);
  hits.set(key, recent);
  return recent.length > perHour;
}

/** The private edit link is `<page id>.<signature>`; nothing is stored for it. */
const sign = (id: string) => createHmac('sha256', env('BASIC_PAGE_SECRET')).update(`edit:${id}`).digest('base64url');
export const editToken = (id: string) => `${id}.${sign(id)}`;
export function idFromToken(token: unknown): string | null {
  if (typeof token !== 'string' || !env('BASIC_PAGE_SECRET')) return null;
  const [id, given, extra] = token.split('.');
  if (!id || !given || extra !== undefined || !/^[a-f0-9]{24}$/.test(id)) return null;
  const [a, b] = [Buffer.from(given), Buffer.from(sign(id))];
  return a.length === b.length && timingSafeEqual(a, b) ? id : null;
}
