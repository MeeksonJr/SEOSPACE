import { NextRequest, NextResponse } from "next/server";

const PRIMARY_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "seospace.pro",
  "www.seospace.pro",
]);

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/p/") ||
    pathname === "/favicon.ico"
  ) {
    return NextResponse.next();
  }

  const rawHost = req.headers.get("host") || "";
  const host = rawHost.toLowerCase().split(":")[0];

  if (!host || PRIMARY_HOSTS.has(host) || host.endsWith(".vercel.app")) {
    return NextResponse.next();
  }

  try {
    const resolveUrl = `${req.nextUrl.origin}/api/portal/resolve-host?host=${encodeURIComponent(host)}`;
    const res = await fetch(resolveUrl, { cache: "no-store" });
    if (!res.ok) return NextResponse.next();

    const data = (await res.json()) as { agencySlug?: string | null };
    if (!data?.agencySlug) return NextResponse.next();

    const trimmed = pathname.replace(/^\/+|\/+$/g, "");
    if (!trimmed) {
      return NextResponse.next();
    }

    const rewriteUrl = req.nextUrl.clone();
    rewriteUrl.pathname = `/p/${encodeURIComponent(data.agencySlug)}/${trimmed}`;
    return NextResponse.rewrite(rewriteUrl);
  } catch {
    return NextResponse.next();
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
