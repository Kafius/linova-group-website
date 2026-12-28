// The logo and photo on a published Basic Page.
import type { APIRoute } from 'astro';
import { getPicture, getRecord, idForSlug } from '../../../lib/basic-page/store';

export const prerender = false;

export const GET: APIRoute = async ({ params }) => {
  const file = params.file ?? '';
  const id = await idForSlug(params.slug ?? '');
  const record = id ? await getRecord(id) : null;
  if (!id || !record || !['live', 'owned'].includes(record.status) || ![record.logo, record.photo, ...record.menu].includes(file)) return new Response('Not found', { status: 404 });
  const picture = await getPicture(id, file);
  if (!picture) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(picture.bytes), {
    headers: { 'Content-Type': picture.type, 'Cache-Control': 'public, max-age=31536000, immutable' },
  });
};
