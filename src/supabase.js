import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const SUPABASE_ON = Boolean(url && key);
// Publishable key is safe in the browser: access is enforced by Row Level Security (supabase/schema.sql).
export const supabase = SUPABASE_ON ? createClient(url, key) : null;
