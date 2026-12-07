/**
 * LLM client — OpenAI-compatible chat completions.
 * Defaults to Groq but works with any OpenAI-compatible endpoint
 * (Ollama, OpenAI, Anthropic-compat, etc.) via env config.
 */

const LLM_API_URL = process.env.LLM_API_URL ?? "https://api.groq.com/openai/v1";
const LLM_API_KEY = process.env.LLM_API_KEY ?? "";
const LLM_MODEL =
  process.env.LLM_MODEL && process.env.LLM_MODEL !== "openai/gpt-oss-120b"
    ? process.env.LLM_MODEL
    : "llama-3.3-70b-versatile";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface ChatOptions {
  temperature?: number;
  maxTokens?: number;
  /** Force JSON object output (supported by Groq/OpenAI). */
  json?: boolean;
}

export async function chatCompletion(
  messages: ChatMessage[],
  opts: ChatOptions = {},
): Promise<string> {
  if (!LLM_API_KEY) {
    throw new Error("LLM_API_KEY is not configured in server environment.");
  }

  const res = await fetch(`${LLM_API_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${LLM_API_KEY}`,
    },
    body: JSON.stringify({
      model: LLM_MODEL,
      messages,
      temperature: opts.temperature ?? 0.4,
      max_tokens: opts.maxTokens ?? 2048,
      ...(opts.json ? { response_format: { type: "json_object" } } : {}),
    }),
  });

  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!res.ok) {
    const detail =
      data?.error?.message || (text && text.length < 200 ? text : `HTTP ${res.status}`);
    throw new Error(`LLM request failed (${res.status}): ${detail}`);
  }

  let content = data?.choices?.[0]?.message?.content ?? "";
  // Strip reasoning/think tags if present
  content = content.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  if (!content) {
    throw new Error("LLM returned an empty response.");
  }
  return content;
}

export { LLM_MODEL };

