import type { APIRoute } from 'astro';
import { accountsOpen, auth, markSignedIn, safeNext } from '../../lib/accounts/session';

export const prerender = false;

export const GET: APIRoute = async (context) => {
  const code = context.url.searchParams.get('code');
  if (!accountsOpen() || !code) return context.redirect('/account/sign-in?why=google');
  const { error } = await auth(context).auth.exchangeCodeForSession(code);
  if (error) return context.redirect('/account/sign-in?why=google');
  markSignedIn(context);
  return context.redirect(safeNext(context.url.searchParams.get('next')));
};
