// Minimal OpenRouter chat client (OpenAI-compatible API, plain fetch).

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export async function chat({
  model,
  messages,
  maxTokens,
  reasoningEffort,
  providers,
  signal,
}: {
  model: string;
  messages: ChatMessage[];
  maxTokens: number;
  /** "low" / "medium" / "high", or "none" to turn thinking off. */
  reasoningEffort?: string;
  /** Preferred inference providers in order, e.g. ["cerebras", "groq"]. Falls back to others. */
  providers?: string[];
  signal?: AbortSignal;
}): Promise<string> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set — add it to .env.local");

  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    signal,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "X-Title": "Tabs",
    },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      // "none" turns thinking off (hybrid models think by default); unset sends nothing.
      ...(reasoningEffort === "none"
        ? { reasoning: { enabled: false } }
        : reasoningEffort
          ? { reasoning: { effort: reasoningEffort } }
          : {}),
      ...(providers?.length ? { provider: { order: providers, allow_fallbacks: true } } : {}),
      messages,
    }),
  });

  if (!res.ok) {
    throw new Error(`OpenRouter ${res.status}: ${await res.text()}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? "";
}
