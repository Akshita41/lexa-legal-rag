/** @type {import('next').NextConfig} */
const { withSentryConfig } = require("@sentry/nextjs");

const nextConfig = {
  reactStrictMode: true,
  // pdf-parse is a server-only CommonJS package. Mark it external so Next.js
  // does not try to bundle it into the serverless function (which breaks it).
  experimental: {
    serverComponentsExternalPackages: ["pdf-parse"],
  },
};

// Sentry wraps the Next.js config to auto-instrument server + client errors.
// Source map upload only runs when SENTRY_AUTH_TOKEN is present (i.e. in CI/prod).
module.exports = withSentryConfig(nextConfig, {
  silent: true,
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  disableLogger: true,
});
