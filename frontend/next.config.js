/** @type {import('next').NextConfig} */
const backend = process.env.BACKEND_URL || "http://127.0.0.1:8000";
const isStatic = process.env.STATIC_EXPORT === "1";

const nextConfig = {
  reactStrictMode: true,
  images: { unoptimized: true },
  ...(isStatic
    ? { output: "export" }
    : {
        async rewrites() {
          return [
            { source: "/api/:path*", destination: `${backend}/api/:path*` },
            { source: "/storage/:path*", destination: `${backend}/storage/:path*` },
          ];
        },
      }),
};

module.exports = nextConfig;
