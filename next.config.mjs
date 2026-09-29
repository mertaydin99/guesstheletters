/** @type {import('next').NextConfig} */
const nextConfig = {
  // Keep these as plain Node modules on the server instead of bundling them.
  serverExternalPackages: ['mysql2'],

  async headers() {
    return [
      // The service worker must never be cached, so site updates reach players right away.
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }] },
    ];
  },
};

export default nextConfig;
