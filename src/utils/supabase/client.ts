'use client';

import { createBrowserClient } from '@supabase/ssr';
import { Database } from './database.types';

// ============================================
// Supabase Browser Client
// For use in Client Components (useEffect, event handlers, etc.)
// ============================================

export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

// Singleton instance for reuse across components
let browserClient: ReturnType<typeof createClient> | null = null;

export function getBrowserClient() {
  if (!browserClient) {
    browserClient = createClient();
  }
  return browserClient;
}
