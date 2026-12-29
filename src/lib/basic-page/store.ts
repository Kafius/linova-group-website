// Where pages are kept: a private Vercel Blob store.
//
//   records/<id>.json    everything about one page
//   slugs/<slug>.json    which page owns an address
//   images/<id>/<hash>   logo and photo
//   accounts/<user>/sites/<id>.json   which pages an account owns
//   accounts/<user>/customer.json     its customer number at Stripe
//
// With `npm run dev` and no Blob store connected, the same files are kept in
// .basic-page-dev/ so the flow can be tried on a laptop.
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { del, get, list, put } from '@vercel/blob';
import { env } from './env';
import type { PageData } from '../../basic-page/page';
import type { Billing } from '../../data/plans';

export type Status = 'draft' | 'live' | 'owned' | 'offline';

export interface PageRecord {
  id: string;
  status: Status;
  slug: string;
  page: PageData;
  /** image file name, or '' */
  logo: string;
  photo: string;
  menu: string[];
  billing: Billing;
  customer: string;
  subscription: string;
  /** the account it belongs to; '' only while a visitor is still signing up */
  owner: string;
  /** checkouts already used to put it online, so an old one can't be replayed */
  paid: string[];
  /** the checkout that is open right now, or '' */
  checkout: string;
  createdAt: string;
  updatedAt: string;
}

const PREFIX = 'basic-page';
const onDisk = () => import.meta.env.DEV && !env('BLOB_READ_WRITE_TOKEN') && !env('BLOB_STORE_ID');
const diskPath = (path: string) => join(process.cwd(), '.basic-page-dev', path);
const auth = () => (env('BLOB_READ_WRITE_TOKEN') ? { token: env('BLOB_READ_WRITE_TOKEN') } : {});

async function read(path: string): Promise<Buffer | null> {
  if (onDisk()) return readFile(diskPath(path)).catch(() => null);
  const found = await get(`${PREFIX}/${path}`, { access: 'private', useCache: false, ...auth() });
  if (!found?.stream) return null;
  return Buffer.from(await new Response(found.stream).arrayBuffer());
}

async function write(path: string, body: Buffer | string, type: string, opts: { overwrite?: boolean; ttlDays?: number } = {}) {
  if (onDisk()) {
    await mkdir(dirname(diskPath(path)), { recursive: true });
    await writeFile(diskPath(path), body, { flag: opts.overwrite ? 'w' : 'wx' });
    return;
  }
  await put(`${PREFIX}/${path}`, body, {
    access: 'private',
    contentType: type,
    allowOverwrite: opts.overwrite ?? false,
    addRandomSuffix: false,
    ...(opts.ttlDays ? { ttlDays: opts.ttlDays } : {}),
    ...auth(),
  });
}

async function names(folder: string): Promise<string[]> {
  if (onDisk()) return readdir(diskPath(folder)).catch(() => []);
  const found: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: `${PREFIX}/${folder}/`, cursor, ...auth() });
    found.push(...page.blobs.map((b) => b.pathname.split('/').pop()!));
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return found;
}

async function remove(path: string) {
  if (onDisk()) await rm(diskPath(path), { force: true });
  else await del(`${PREFIX}/${path}`, auth());
}

export const newId = () => randomBytes(12).toString('hex');

export async function getRecord(id: string): Promise<PageRecord | null> {
  const raw = await read(`records/${id}.json`);
  return raw ? { owner: '', paid: [], checkout: '', ...JSON.parse(raw.toString('utf8')) } : null;
}

/** Pages nobody paid for clear themselves out after 30 days. */
export async function saveRecord(record: PageRecord) {
  record.updatedAt = new Date().toISOString();
  await write(`records/${record.id}.json`, JSON.stringify(record), 'application/json', {
    overwrite: true,
    ttlDays: record.status === 'draft' ? 30 : undefined,
  });
}

export async function idForSlug(slug: string): Promise<string | null> {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return null;
  const raw = await read(`slugs/${slug}.json`);
  return raw ? JSON.parse(raw.toString('utf8')).id : null;
}

/** Takes the first free address: my-shop, then my-shop-2, my-shop-3... The write
 *  refuses to overwrite, so two customers can never end up with the same one. */
export async function claimSlug(wanted: string, id: string): Promise<string> {
  for (let n = 1; n <= 50; n++) {
    const slug = n === 1 ? wanted : `${wanted}-${n}`;
    const owner = await idForSlug(slug);
    if (owner === id) return slug;
    if (owner) continue;
    try {
      await write(`slugs/${slug}.json`, JSON.stringify({ id }), 'application/json');
      return slug;
    } catch (err) {
      const now = await idForSlug(slug);
      if (now === id) return slug;
      if (!now) throw err; // storage trouble, not a taken address
    }
  }
  throw new Error(`no free address for ${wanted}`);
}

/* ── accounts ───────────────────────────────────────────────────── */

const isId = (id: string) => /^[a-f0-9]{24}$/.test(id);
const folder = (user: string) => {
  if (!/^[a-f0-9-]{36}$/.test(user)) throw new Error('not an account id');
  return `accounts/${user}`;
};

/** One small file per page, so two tabs saving at once can't lose one. */
export const linkSite = (user: string, id: string) => write(`${folder(user)}/sites/${id}.json`, '{}', 'application/json', { overwrite: true });

/** Newest first. The page itself says who owns it; the link only finds it. */
export async function sitesOf(user: string): Promise<PageRecord[]> {
  const ids = (await names(`${folder(user)}/sites`)).map((n) => n.replace(/\.json$/, '')).filter(isId);
  const records = await Promise.all(ids.map(getRecord));
  return records.filter((r): r is PageRecord => r?.owner === user).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** null unless this account owns the page, whatever the reason. */
export async function siteOf(user: string, id: unknown): Promise<PageRecord | null> {
  if (typeof id !== 'string' || !isId(id)) return null;
  const record = await getRecord(id);
  return record?.owner === user ? record : null;
}

export async function deleteDraft(user: string, record: PageRecord) {
  if (record.status !== 'draft') return;
  await remove(`${folder(user)}/sites/${record.id}.json`);
  await remove(`records/${record.id}.json`);
}

export async function customerOf(user: string): Promise<string> {
  const raw = await read(`${folder(user)}/customer.json`);
  return raw ? JSON.parse(raw.toString('utf8')).id : '';
}

/** Keeps the first number saved, so an account never ends up with two. */
export async function keepCustomer(user: string, id: string): Promise<string> {
  try {
    await write(`${folder(user)}/customer.json`, JSON.stringify({ id }), 'application/json');
    return id;
  } catch (err) {
    const kept = await customerOf(user);
    if (!kept) throw err;
    return kept;
  }
}

/* ── pictures ───────────────────────────────────────────────────── */

const kinds = [
  { ext: 'png', type: 'image/png', test: (b: Buffer) => b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) },
  { ext: 'jpg', type: 'image/jpeg', test: (b: Buffer) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: 'webp', type: 'image/webp', test: (b: Buffer) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' },
] as const;

export interface Picture {
  file: string;
  type: (typeof kinds)[number]['type'];
  bytes: Buffer;
}

/** Accepts a data: address only if the bytes really are a PNG, JPEG or WebP. */
export function readPicture(value: unknown, max = 900_000): Picture | null {
  if (typeof value !== 'string') return null;
  const match = /^data:image\/[a-z+.-]+;base64,([A-Za-z0-9+/=]+)$/.exec(value);
  if (!match) return null;
  const bytes = Buffer.from(match[1], 'base64');
  const kind = kinds.find((k) => k.test(bytes));
  if (!kind || bytes.length > max) return null;
  return { bytes, type: kind.type, file: `${createHash('sha256').update(bytes).digest('hex').slice(0, 20)}.${kind.ext}` };
}

export interface Pictures {
  logo: Picture | null;
  photo: Picture | null;
  menu: Picture[];
}

/** Reads every picture in a request; null if one of them is broken. */
export function readPictures(body: Record<string, any>, allowMenu: boolean, maxMenu: number): Pictures | null {
  const logo = readPicture(body.logo);
  const photo = readPicture(body.photo);
  const sent = allowMenu && Array.isArray(body.menu) ? body.menu.slice(0, maxMenu) : [];
  const menu = sent.map((m: unknown) => readPicture(m)).filter((m: Picture | null): m is Picture => m !== null);
  return (body.logo && !logo) || (body.photo && !photo) || menu.length !== sent.length ? null : { logo, photo, menu };
}

export const allPictures = (p: Pictures) => [p.logo, p.photo, ...p.menu].filter((x): x is Picture => x !== null);
export const fileNames = (p: Pictures) => ({ logo: p.logo?.file ?? '', photo: p.photo?.file ?? '', menu: p.menu.map((m) => m.file) });

export const savePictures = (id: string, pictures: Pictures, draft: boolean) =>
  Promise.all(allPictures(pictures).map((p) => write(`images/${id}/${p.file}`, p.bytes, p.type, { overwrite: true, ttlDays: draft ? 30 : undefined })));

export async function loadPictures(record: PageRecord): Promise<Pictures> {
  const [logo, photo, ...menu] = await Promise.all([record.logo, record.photo, ...record.menu].map((f) => getPicture(record.id, f)));
  return { logo, photo, menu: menu.filter((m): m is Picture => m !== null) };
}

export async function getPicture(id: string, file: string): Promise<Picture | null> {
  const kind = kinds.find((k) => file.endsWith(`.${k.ext}`));
  if (!kind || !/^[a-f0-9]{20}\.\w+$/.test(file)) return null;
  const bytes = await read(`images/${id}/${file}`);
  return bytes ? { file, type: kind.type, bytes } : null;
}

export const asDataUrl = (p: Picture | null) => (p ? `data:${p.type};base64,${p.bytes.toString('base64')}` : '');
