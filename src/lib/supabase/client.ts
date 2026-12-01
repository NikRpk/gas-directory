// Browser-side Supabase client (public anon key; same project as the other
// bolmso.app apps, so the same user accounts work here).
import { createBrowserClient } from "@supabase/ssr";
import {
  clearBrowserHostOnlySupabaseCookies,
  getBolmsoCookieOptions,
} from "./cookie-options";

let browserClient: ReturnType<typeof createBrowserClient> | null = null;

export function createClient() {
  if (browserClient) return browserClient;

  clearBrowserHostOnlySupabaseCookies(true);
  browserClient = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: getBolmsoCookieOptions(),
    }
  );

  return browserClient;
}
