import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request })
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cs: Array<{name:string;value:string;options?:Record<string,unknown>}>) {
          cs.forEach((c) => request.cookies.set(c.name, c.value))
          response = NextResponse.next({ request })
          cs.forEach((c) => response.cookies.set(c.name, c.value, c.options ?? {}))
        },
      },
    }
  )
  const { data: { user } } = await supabase.auth.getUser()
  const { pathname } = request.nextUrl

  const adminPath  = pathname.startsWith('/admin')
  const vendorPath = pathname.startsWith('/vendor/')
  const buyerPath  = pathname.startsWith('/orders') || pathname.startsWith('/profile')
  const authPath   = pathname === '/login' || pathname === '/signup'

  if (!user && (adminPath || vendorPath || buyerPath)) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  if (user) {
    const { data: profile } = await supabase
      .from('profiles').select('role').eq('id', user.id).single()
    const role = profile?.role ?? 'buyer'

    if (adminPath && role !== 'admin' && role !== 'super_admin') {
      return NextResponse.redirect(new URL('/', request.url))
    }
    if (vendorPath && role !== 'vendor' && role !== 'admin' && role !== 'super_admin') {
      return NextResponse.redirect(new URL('/', request.url))
    }
    if (authPath) {
      return NextResponse.redirect(new URL('/', request.url))
    }
  }

  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api/webhooks).*)'],
}
