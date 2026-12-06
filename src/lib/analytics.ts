import posthog from "posthog-js";

// Product events (PostHog, set up in src/instrumentation-client.ts). A no-op where
// PostHog isn't configured. Never pass the writing itself, only counts and kinds.
export function track(event: string, properties?: Record<string, string | number | boolean>) {
  if (posthog.__loaded) posthog.capture(event, properties);
}
