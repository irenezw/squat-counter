/**
 * Your Supabase project's URL and anon (public) key, from the dashboard under
 * Settings › API. The anon key is safe to publish: row-level security decides
 * what it can touch. Leave both empty to hide every sync feature.
 */
export const SUPABASE_URL = "";
export const SUPABASE_ANON_KEY = "";

export const cloudConfigured = SUPABASE_URL.length > 0 && SUPABASE_ANON_KEY.length > 0;
