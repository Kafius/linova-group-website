// Keys are read when a request comes in, never baked into the build.
import { getSecret } from 'astro:env/server';

export const env = (name: string) => getSecret(name) || '';

/** True once every account the self-serve flow needs is connected. */
export const ready = () =>
  Boolean(
    env('ANTHROPIC_API_KEY') &&
      env('STRIPE_SECRET_KEY') &&
      env('STRIPE_WEBHOOK_SECRET') &&
      env('BASIC_PAGE_SECRET') &&
      env('ACCOUNTS_SUPABASE_URL') &&
      env('ACCOUNTS_SUPABASE_KEY') &&
      (import.meta.env.DEV || env('BLOB_READ_WRITE_TOKEN') || env('BLOB_STORE_ID')),
  );
