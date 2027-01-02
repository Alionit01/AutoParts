/** @type {import('next').NextConfig} */
const nextConfig = {
  ...(process.env.AUTOPARTS_DOCKER_BUILD === "1"
    ? { output: "standalone" }
    : {}),
};

export default nextConfig;
