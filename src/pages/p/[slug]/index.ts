// A customer's published Basic Page.
import type { APIRoute } from 'astro';
import { renderPage } from '../../../basic-page/render';
import { site } from '../../../data/site';
import { findLook, looks } from '../../../lib/basic-page/looks';
import { findSkill } from '../../../lib/basic-page/skills';
import { getRecord, idForSlug } from '../../../lib/basic-page/store';

export const prerender = false;

const notice = (status: number, heading: string, text: string) =>
  new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${heading}</title><style>body{margin:0;min-height:100svh;display:grid;place-items:center;padding:24px;font:1.125rem/1.55 system-ui,sans-serif;color:#1d1d4f}main{max-width:32rem}h1{margin:0 0 .75rem;font-size:2rem;line-height:1.15}p{margin:0}a{color:inherit}</style></head><body><main><h1>${heading}</h1><p>${text}</p></main></body></html>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
  );

export const GET: APIRoute = async ({ params }) => {
  const slug = params.slug ?? '';
  const id = await idForSlug(slug);
  const record = id ? await getRecord(id) : null;
  const skill = record && findSkill(record.page.industry);
  if (!record || !skill || record.status === 'draft') return notice(404, 'There is no page here', `Check the address, or go to <a href="${site.url}">thelinovagroup.com</a>.`);
  if (record.status === 'offline') return notice(410, 'This page is offline', 'If this is your business, use your private edit link or <a href="/contact">send us a message</a> to bring it back.');

  const url = `${site.url}/p/${slug}`;
  const picture = (file: string) => (file ? `/p/${slug}/${file}` : '');
  const shared = record.photo || record.logo;
  const look = findLook(record.page.look) ?? looks[0];
  const html = renderPage(record.page, skill, look, (findLook(record.page.font) ?? look).type, {
    logo: picture(record.logo),
    photo: picture(record.photo),
    menu: record.menu.map(picture),
    url,
    shareImage: shared ? `${url}/${shared}` : undefined,
  });
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      // Vercel keeps a copy for a minute, so an edit or a cancellation shows quickly.
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'Vercel-CDN-Cache-Control': 'max-age=60',
    },
  });
};
