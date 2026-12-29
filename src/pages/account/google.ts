// "Continue with Google": sends them to Google, who sends them back to /account/callback.
import type { APIRoute } from 'astro';
import { accountsOpen, auth, googleOn, safeNext } from '../../lib/accounts/session';
import { origin } from '../../lib/basic-page/billing';

export const prerender = false;

export const POST: APIRoute = async (context) => {
  if (!accountsOpen() || !googleOn()) return context.redirect('/account/sign-in');
  const next = safeNext((await context.request.formData()).get('next'));
  const { data, error } = await auth(context).auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${origin(context.url)}/account/callback?next=${encodeURIComponent(next)}`, skipBrowserRedirect: true },
  });
  return context.redirect(error || !data.url ? '/account/sign-in?why=google' : data.url, 303);
};
