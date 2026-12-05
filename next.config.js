// A deployed build must name its backend; silently falling back to localhost
// ships a site that cannot reach any API. (NETLIFY is set on Netlify builds.)
if (process.env.NETLIFY && !process.env.NEXT_PUBLIC_API_BASE_URL) {
  throw new Error(
    'NEXT_PUBLIC_API_BASE_URL is not set. Set it in Netlify -> Site settings -> Environment variables ' +
      '(use /proxy together with BACKEND_API_URL to keep the backend URL out of the browser).'
  )
}
if (process.env.NETLIFY && process.env.NEXT_PUBLIC_API_BASE_URL?.startsWith('/') && !process.env.BACKEND_API_URL) {
  throw new Error('NEXT_PUBLIC_API_BASE_URL is relative, so BACKEND_API_URL (server-only) must be set for the /proxy rewrite.')
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000'
  },
  async rewrites() {
    const apiBase = process.env.BACKEND_API_URL || 'http://localhost:8000'
    const apiBase2 = process.env.BACKEND_API_URL2 || 'http://localhost:8000'
    return [
      {
        source: '/proxy/api2/:path*',
        destination: `${apiBase2}/:path*`,
      },
      {
        source: '/proxy/:path*',
        destination: `${apiBase}/:path*`,
      },
    ]
  },
}

module.exports = nextConfig