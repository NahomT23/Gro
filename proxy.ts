import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, isValidSession } from "@/server/admin/session";
import { LOCALE_COOKIE, defaultLocale, isLocale } from "@/lib/i18n/config";

/**
 * 1. /admin: first line of defence. Visitors without a valid session go to
 *    the login page (every admin page and server action also checks).
 * 2. Everything else: locale routing.
 *    - /am/...           -> served as is (Amharic)
 *    - /en/...           -> redirected to the unprefixed URL (one URL per page)
 *    - /... (no prefix)  -> English, rewritten internally to /en/...; if the
 *                           visitor chose Amharic before (cookie), redirect to /am/...
 */
export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (pathname === "/admin/login") return NextResponse.next();
    const ok = await isValidSession(req.cookies.get(ADMIN_COOKIE)?.value, process.env.ADMIN_SESSION_SECRET);
    if (!ok) {
      const url = req.nextUrl.clone();
      url.pathname = "/admin/login";
      url.search = "";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  const first = pathname.split("/")[1];

  if (first === defaultLocale) {
    const url = req.nextUrl.clone();
    url.pathname = pathname.slice(defaultLocale.length + 1) || "/";
    return NextResponse.redirect(url, 308);
  }

  if (isLocale(first)) return NextResponse.next();

  const preferred = req.cookies.get(LOCALE_COOKIE)?.value;
  if (isLocale(preferred) && preferred !== defaultLocale) {
    const url = req.nextUrl.clone();
    url.pathname = `/${preferred}${pathname === "/" ? "" : pathname}`;
    return NextResponse.redirect(url);
  }

  const url = req.nextUrl.clone();
  url.pathname = `/${defaultLocale}${pathname === "/" ? "" : pathname}`;
  url.search = search;
  return NextResponse.rewrite(url);
}

export const config = {
  // Skip API routes, Next internals, metadata images and any path with a file extension.
  matcher: ["/((?!api/|_next/|opengraph-image|.*\\..*).*)"],
};
