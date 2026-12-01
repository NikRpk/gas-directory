import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isAdminEmail } from "@/lib/admin";
import {
  analyzeSupabaseAuthCookies,
  appendHostOnlySupabaseCookieClears,
  applySupabaseCookiesToResponse,
  getBolmsoCookieOptions,
  isBolmsoHostname,
  type CookieEntry,
} from "@/lib/supabase/cookie-options";

function redirectPreservingCookies(url: URL, source: NextResponse): NextResponse {
  const redirect = NextResponse.redirect(url);
  for (const header of source.headers.getSetCookie()) {
    redirect.headers.append("Set-Cookie", header);
  }
  return redirect;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const host =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    request.nextUrl.hostname;
  const cookieOptions = getBolmsoCookieOptions(host);

  // Refresh the Supabase session on every request (standard @supabase/ssr flow).
  let response = NextResponse.next({ request });

  const { candidates, authCookieNames, hasAmbiguousAuthCookies } =
    analyzeSupabaseAuthCookies(
      request.headers.get("cookie"),
      request.cookies.getAll()
    );

  let user = null;
  let lastBuffered: CookieEntry[] = [];

  if (!hasAmbiguousAuthCookies) {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookieOptions,
        cookies: {
          getAll() {
            return candidates[0];
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) =>
              request.cookies.set(name, value)
            );
            response = NextResponse.next({ request });
            applySupabaseCookiesToResponse(
              response.headers,
              (name, value, options) => response.cookies.set(name, value, options),
              cookiesToSet
            );
          },
        },
      }
    );

    const { data } = await supabase.auth.getUser();
    user = data.user;
  } else {
    for (const candidateCookies of candidates) {
      const buffered: CookieEntry[] = [];
      const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
          cookieOptions,
          cookies: {
            getAll: () => candidateCookies,
            setAll(cookiesToSet) {
              buffered.push(...cookiesToSet);
            },
          },
        }
      );
      const { data } = await supabase.auth.getUser();
      lastBuffered = buffered;
      if (data.user) {
        user = data.user;
        if (buffered.length > 0) {
          applySupabaseCookiesToResponse(
            response.headers,
            (name, value, options) => response.cookies.set(name, value, options),
            buffered
          );
        }
        if (isBolmsoHostname(host) && authCookieNames.length > 0) {
          appendHostOnlySupabaseCookieClears(
            response.headers,
            authCookieNames,
            cookieOptions.secure
          );
        }
        break;
      }
    }

    if (!user) {
      if (lastBuffered.length > 0) {
        applySupabaseCookiesToResponse(
          response.headers,
          (name, value, options) => response.cookies.set(name, value, options),
          lastBuffered
        );
      }
      if (isBolmsoHostname(host) && authCookieNames.length > 0) {
        appendHostOnlySupabaseCookieClears(
          response.headers,
          authCookieNames,
          cookieOptions.secure
        );
      }
    }
  }

  // Only /admin and /api/admin need protection; everything else is public.
  const isAdminPage = pathname.startsWith("/admin");
  const isAdminApi = pathname.startsWith("/api/admin");

  if (!isAdminPage && !isAdminApi) {
    return response;
  }

  if (!user) {
    if (isAdminApi) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const url = new URL("/login", request.url);
    url.searchParams.set("next", pathname);
    return redirectPreservingCookies(url, response);
  }

  if (!isAdminEmail(user.email)) {
    if (isAdminApi) {
      return NextResponse.json(
        { error: "This account is not an admin" },
        { status: 403 }
      );
    }
    const url = new URL("/login", request.url);
    url.searchParams.set("error", "not-admin");
    return redirectPreservingCookies(url, response);
  }

  return response;
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/api/admin/:path*"],
};
