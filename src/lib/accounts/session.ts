// Customer accounts: who is signed in. Supabase keeps the passwords and sends
// the emails; everything happens on our server, so no sign-in token is ever
// readable by scripts in the browser.
import type { APIContext } from 'astro';
import { createServerClient, parseCookieHeader } from '@supabase/ssr';
import { basicPageOpen } from '../../data/plans';
import { env } from '../basic-page/env';

type Context = Pick<APIContext, 'cookies' | 'request' | 'url'>;

export interface User {
  id: string;
  email: string;
  name: string;
}

const COOKIE = 'linova-account';
/** Says only "someone is signed in here", so the header can show My account. */
const HINT = 'linova_in';
/** Set for a few minutes after a reset link, which is what allows a new password. */
const RESET = 'linova_reset';

/** Own names on purpose: this project already has older SUPABASE_* settings. */
export const accountsReady = () => Boolean(env('ACCOUNTS_SUPABASE_URL') && env('ACCOUNTS_SUPABASE_KEY'));
/** Open to customers, or being tried out on a preview or a laptop. */
export const accountsOpen = () => accountsReady() && (basicPageOpen || import.meta.env.DEV || process.env.VERCEL_ENV === 'preview');
export const googleOn = () => env('ACCOUNTS_GOOGLE') === 'true';

const secure = !import.meta.env.DEV;

export function auth({ cookies, request }: Context) {
  return createServerClient(env('ACCOUNTS_SUPABASE_URL'), env('ACCOUNTS_SUPABASE_KEY'), {
    cookieOptions: { name: COOKIE },
    cookies: {
      getAll: () => parseCookieHeader(request.headers.get('cookie') ?? '').map(({ name, value }) => ({ name, value: value ?? '' })),
      setAll: (all) => {
        for (const { name, value, options } of all) cookies.set(name, value, { ...options, path: '/', httpOnly: true, secure, sameSite: 'lax' });
      },
    },
  });
}

/** Checked with Supabase every time, never read off the cookie alone. */
export async function currentUser(context: Context): Promise<User | null> {
  if (!accountsReady() || !(context.request.headers.get('cookie') ?? '').includes(COOKIE)) return null;
  const { data, error } = await auth(context).auth.getUser();
  if (error && error.status !== 400 && error.status !== 401 && error.status !== 403 && error.name !== 'AuthSessionMissingError') console.error('[accounts] user', error.message);
  const u = data?.user;
  if (!u?.id || !u.email) return null;
  return { id: u.id, email: u.email, name: String(u.user_metadata?.name ?? '').slice(0, 80) };
}

export const markSignedIn = ({ cookies }: Context) => cookies.set(HINT, '1', { path: '/', maxAge: 60 * 60 * 24 * 400, sameSite: 'lax', secure });
export const markSignedOut = ({ cookies }: Context) => cookies.delete(HINT, { path: '/' });
export const allowNewPassword = ({ cookies }: Context) => cookies.set(RESET, '1', { path: '/account', maxAge: 15 * 60, httpOnly: true, sameSite: 'lax', secure });
export const mayPickNewPassword = ({ cookies }: Context) => cookies.has(RESET);
export const endNewPassword = ({ cookies }: Context) => cookies.delete(RESET, { path: '/account' });

/** Where to go after signing in. Only our own account and builder pages. */
export function safeNext(value: unknown): string {
  const to = typeof value === 'string' ? value : '';
  return /^\/(account|start)(?:[/?][\w\-./?=&%]*)?$/.test(to) && !to.includes('..') ? to : '/account';
}

/** Where someone was headed travels inside the confirmation email, packed so
 *  no email program can mangle it, and checked again on the way back. */
export const packNext = (next: string) => Buffer.from(next).toString('base64url');
export const unpackNext = (value: string | null) => safeNext(Buffer.from(value ?? '', 'base64url').toString('utf8'));

export const signInFor = (path: string) => `/account/sign-in?next=${encodeURIComponent(path)}`;
