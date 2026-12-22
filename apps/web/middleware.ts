// admin.capitolreceipts.com serves the admin portal at its root.
// /es and /es/ 301 to /es/members so the Spanish entry point matches the hub.
import { NextResponse, type NextRequest } from 'next/server';
export const config = { matcher: ['/', '/es', '/es/'] };
export function middleware(req: NextRequest) {
  const host = (req.headers.get('host') || '').toLowerCase();
  if (host.startsWith('admin.')) return NextResponse.rewrite(new URL('/admin-portal', req.url));
  const path = req.nextUrl.pathname;
  if (path === '/es' || path === '/es/') {
    const url = req.nextUrl.clone();
    url.pathname = '/es/members';
    return NextResponse.redirect(url, 301);
  }
}
