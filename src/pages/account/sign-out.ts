import type { APIRoute } from 'astro';
import { accountsReady, auth, markSignedOut } from '../../lib/accounts/session';

export const prerender = false;

export const POST: APIRoute = async (context) => {
  if (accountsReady()) await auth(context).auth.signOut({ scope: 'local' });
  markSignedOut(context);
  return context.redirect('/account/sign-in?why=out', 303);
};
export const GET: APIRoute = ({ redirect }) => redirect('/account');
