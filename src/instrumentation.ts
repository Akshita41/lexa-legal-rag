// Next.js instrumentation hook — loads the correct Sentry config per runtime.
// Required by @sentry/nextjs v8 so server/edge errors are captured.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("../sentry.server.config");
  }
  if (process.env.NEXT_RUNTIME === "edge") {
    await import("../sentry.server.config");
  }
}
