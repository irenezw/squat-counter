/**
 * The Supabase project, from environment variables: .env.local in development,
 * repository variables in the GitHub Pages deploy (.github/workflows/deploy.yml).
 * Both values are public by design and end up in the shipped bundle; row-level
 * security decides what they can touch. With either missing, sync stays off and
 * every sync feature is hidden. The sb_secret_... key is never used here.
 */
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? "";
export const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "";

export const cloudConfigured = SUPABASE_URL.length > 0 && SUPABASE_PUBLISHABLE_KEY.length > 0;
