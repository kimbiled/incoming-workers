import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  ...(process.env.NODE_ENV === 'production' ? { output: 'export' as const } : {}),
  async rewrites() {
    return process.env.NODE_ENV === 'production' ? [] : [
      { source: '/faceid-api/:path*', destination: 'http://127.0.0.1:8000/:path*' },
    ];
  },
  images: {
    unoptimized: true,
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '2mb',
    },
  },
};
export default nextConfig;
