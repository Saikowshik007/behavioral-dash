const nextConfig = {
  images: {
    unoptimized: true,
  },
  reactStrictMode: true,
  async redirects() {
    return ['/dashboard', '/prep'].map((source) => ({
      source, destination: '/', permanent: true,
    }));
  },
};

module.exports = nextConfig
