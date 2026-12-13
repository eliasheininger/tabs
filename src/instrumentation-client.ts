import posthog from "posthog-js";

// Basic product analytics (PostHog). Only runs where the token is set; leave it unset
// and nothing is sent.
// No session recordings and element text is masked: people's writing never leaves.
const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
if (token) {
  posthog.init(token, {
    api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
    defaults: "2026-05-30",
    disable_session_recording: true,
    mask_all_text: true,
    capture_exceptions: true,
  });
}
