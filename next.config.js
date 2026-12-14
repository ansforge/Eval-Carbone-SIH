/** @type {import('next').NextConfig} */
module.exports = {
  experimental: {
    serverActions: {
      // Above the 1 MB a referential may weigh (src/validation.ts), so the request carries it and that limit is the one that answers
      bodySizeLimit: '2mb',
    },
  },
  output: 'standalone',
  poweredByHeader: false,
}
