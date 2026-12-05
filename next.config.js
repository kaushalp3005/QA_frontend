// A deployed build must name its backend; silently falling back to localhost
// ships a site that cannot reach any API. (NETLIFY is set on Netlify builds.)
if (process.env.NETLIFY && !process.env.NEXT_PUBLIC_API_BASE_URL) {
  throw new Error(
    'NEXT_PUBLIC_API_BASE_URL is not set. It comes from [build.environment] in netlify.toml.'
  )
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000'
  },
}

module.exports = nextConfig
