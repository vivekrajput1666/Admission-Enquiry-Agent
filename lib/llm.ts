import "server-only";
import Anthropic from "@anthropic-ai/sdk";

/*
 * The only file that knows which LLM provider is used.
 * No LLM_API_KEY  -> the chat runs in demo mode.
 * LLM_PROVIDER=anthropic -> Claude, through the official SDK.
 * LLM_PROVIDER=openai-compatible (default) -> Gemini, Groq, OpenRouter, OpenAI, etc.
 */
export type ChatMessage = { role: "user" | "assistant"; content: string };

export const llmConfigured = () => Boolean(process.env.LLM_API_KEY);

const TIMEOUT_MS = 20_000;
const MAX_TOKENS = 2_000;

async function askClaude(system: string, messages: ChatMessage[]) {
  const model = process.env.LLM_MODEL || "claude-haiku-5-5";
  const client = new Anthropic({ apiKey: process.env.LLM_API_KEY, timeout: TIMEOUT_MS, maxRetries: 1 });
  const response = await client.messages.create({
    model,
    max_tokens: MAX_TOKENS,
    system,
    messages,
    // Short factual answers: low effort keeps replies fast and cheap.
    ...(model.includes("haiku-4") ? {} : { output_config: { effort: "low" as const } }),
  });
  if (response.stop_reason !== "end_turn") throw new Error(`LLM stopped: ${response.stop_reason}`);
  return response.content.map((b) => (b.type === "text" ? b.text : "")).join("");
}

async function askOpenAiCompatible(system: string, messages: ChatMessage[]) {
  const baseUrl = process.env.LLM_BASE_URL;
  const model = process.env.LLM_MODEL;
  if (!baseUrl || !model) throw new Error("Set LLM_BASE_URL and LLM_MODEL");
  const res = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.LLM_API_KEY}` },
    body: JSON.stringify({
      model,
      max_tokens: MAX_TOKENS,
      messages: [{ role: "system", content: system }, ...messages],
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`LLM request failed with status ${res.status}`);
  const data = await res.json();
  const choice = data?.choices?.[0];
  if (choice?.finish_reason === "length") throw new Error("LLM reply was cut off");
  return String(choice?.message?.content ?? "");
}

export async function askLlm(system: string, messages: ChatMessage[]) {
  const ask = process.env.LLM_PROVIDER === "anthropic" ? askClaude : askOpenAiCompatible;
  const reply = (await ask(system, messages)).trim();
  if (!reply) throw new Error("LLM returned an empty reply");
  return reply;
}
