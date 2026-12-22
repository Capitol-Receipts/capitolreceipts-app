// /About and /MEMBER/C000127/... answer at the lowercase address with a permanent redirect, so there is one address
// per page. Only the first path segment is lowercased: record ids (C000127, WA) keep their case.
// /es and /es/ are the Spanish entry points and 301 to /es/members, the Spanish members hub.
import { NextResponse, type NextRequest } from 'next/server';
export const config = { matcher: ['/es', '/es/', '/:first([^/]*[A-Z][^/]*)/:rest*'] };
export function middleware(req: NextRequest) {
  const url = req.nextUrl.clone();
  if (url.pathname === '/es' || url.pathname === '/es/') {
    url.pathname = '/es/members';
    return NextResponse.redirect(url, 301);
  }
  const [, first, ...rest] = url.pathname.split('/');
  if (first === first.toLowerCase()) return;
  url.pathname = '/' + [first.toLowerCase(), ...rest].join('/');
  return NextResponse.redirect(url, 308);
}
