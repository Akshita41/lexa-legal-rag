// Sentry initialisation for the BROWSER. Loaded automatically by @sentry/nextjs.
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  // Capture 10% of transactions for performance monitoring in production.
  tracesSampleRate: 0.1,
  // No-op if DSN is empty (local dev) — keeps console quiet.
  enabled: !!process.env.NEXT_PUBLIC_SENTRY_DSN,
});
