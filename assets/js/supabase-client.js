// Life With Hope - Supabase browser client
// Replace both placeholders with your Supabase Project URL and publishable key.
// NEVER put a service_role / secret key in browser code.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://kcrqqaetqfajcxmikfuq.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_Nrdqz9985GR3N_ei-DKVPA_WC77DQIr';

if (SUPABASE_URL.startsWith('PASTE_') || SUPABASE_PUBLISHABLE_KEY.startsWith('PASTE_')) {
  console.warn('Set your Supabase URL and publishable key in assets/js/supabase-client.js');
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});
