import { afterEach, describe, expect, it, vi } from "vitest";
import { answerChat, detectLanguage, isSafeReply, redact } from "@/lib/agent";
import { QUESTIONS } from "./questions";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const ask = (content: string) => answerChat([{ role: "user", content }]);

describe("demo mode: 20 questions", () => {
  it.each(QUESTIONS)("$q", async ({ q, must, mustNot, lead }) => {
    const answer = await ask(q);
    expect(answer.mode).toBe("demo");
    expect(answer.reply).toMatch(must);
    if (mustNot) expect(answer.reply).not.toMatch(mustNot);
    if (lead) expect(answer.offerLead).toBe(true);
    expect(isSafeReply(answer.reply)).toBe(true);
  });
});

it("remembers the course from earlier in the conversation", async () => {
  const answer = await answerChat([
    { role: "user", content: "Tell me about AI Engineering" },
    { role: "assistant", content: "..." },
    { role: "user", content: "and the fee?" },
  ]);
  expect(answer.reply).toContain("₹40,000");
});

it("detects the visitor's language", () => {
  expect(detectLanguage("What are the fees?")).toBe("en");
  expect(detectLanguage("fees kitni hai")).toBe("hinglish");
  expect(detectLanguage("फीस कितनी है")).toBe("hi");
});

describe("reply guard", () => {
  it.each([
    "The fee is ₹30,000.",
    "You get 20% off.",
    "We guarantee a job.",
    "Yes, a scholarship is available.",
    "The next batch starts on 15 January.",
    "The fee is around forty thousand.",
    "फ़ीस ₹३०,००० है।",
  ])("rejects: %s", (reply) => expect(isSafeReply(reply)).toBe(false));

  it.each(["The fee is ₹45,000 for 6 months.", "We do not guarantee a job.", "1. Morning\n2. Evening"])(
    "allows: %s",
    (reply) => expect(isSafeReply(reply)).toBe(true),
  );
});

describe("with an LLM key (provider mocked)", () => {
  const mockLlm = (content: string) => {
    vi.stubEnv("LLM_API_KEY", "test-key");
    vi.stubEnv("LLM_PROVIDER", "openai-compatible");
    vi.stubEnv("LLM_BASE_URL", "https://llm.test/v1");
    vi.stubEnv("LLM_MODEL", "test-model");
    const fetchMock = vi.fn(async () => Response.json({ choices: [{ message: { content } }] }));
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  };

  it("returns the model's reply and turns the form tag into a flag", async () => {
    mockLlm("The fee is ₹45,000. [[FORM]]");
    expect(await ask("full stack fee?")).toEqual({ reply: "The fee is ₹45,000.", offerLead: true, mode: "ai" });
  });

  it("replaces an invented fee with the safe fallback", async () => {
    mockLlm("Special price today: ₹9,999!");
    const answer = await ask("full stack fee?");
    expect(answer.reply).toMatch(/team will confirm/);
    expect(answer.offerLead).toBe(true);
  });

  it("never sends discount requests to the model", async () => {
    const fetchMock = mockLlm("Sure, 50% off!");
    const answer = await ask("any discount?");
    expect(answer.reply).toMatch(/can't offer/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(["Data science course ki fees kya hai?", "क्या हॉस्टल की सुविधा है?", "Can I pay in EMI?"])(
    "answers out-of-scope topics without the model: %s",
    async (q) => {
      const fetchMock = mockLlm("It is not available.");
      const answer = await ask(q);
      expect(answer.reply).toMatch(/team|टीम/);
      expect(answer.offerLead).toBe(true);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("falls back to demo answers if the provider fails", async () => {
    mockLlm("x");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 500 })));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const answer = await ask("full stack fee?");
    expect(answer.mode).toBe("demo");
    expect(answer.reply).toContain("₹45,000");
  });
});

describe("personal details filter", () => {
  it.each([
    "9876543210",
    "+91 98765 43210",
    "098765-43210",
    "(+91) 98765.43210",
    "९८७६५४३२१०",
    "asha.k+test@example.co.in",
  ])("removes %s", (value) => {
    const out = redact(`my contact is ${value} ok`);
    expect(out).not.toContain(value);
    expect(out).toMatch(/removed\]/);
    expect(out).toContain("ok");
  });

  it.each(["The fee is ₹45,000.", "Batch is 8:00 AM to 10:00 AM", "I passed in 2024, 6 months ago"])(
    "leaves %s alone",
    (text) => expect(redact(text)).toBe(text),
  );

  it("filters every message sent to the provider, history included", async () => {
    vi.stubEnv("LLM_API_KEY", "test-key");
    vi.stubEnv("LLM_PROVIDER", "openai-compatible");
    vi.stubEnv("LLM_BASE_URL", "https://llm.test/v1");
    vi.stubEnv("LLM_MODEL", "test-model");
    const fetchMock = vi.fn<typeof fetch>(async () => Response.json({ choices: [{ message: { content: "Okay." } }] }));
    vi.stubGlobal("fetch", fetchMock);
    await answerChat([
      { role: "user", content: "my number is 9876543210" },
      { role: "assistant", content: "noted" },
      { role: "user", content: "mail me at asha@example.com about fees" },
    ]);
    const sent = String(fetchMock.mock.calls[0][1]?.body);
    expect(sent).not.toContain("9876543210");
    expect(sent).not.toContain("asha@example.com");
    expect(sent).toContain("about fees");
  });
});

describe("with Claude selected (API mocked)", () => {
  const mockClaude = (body: object) => {
    vi.stubEnv("LLM_API_KEY", "test-key");
    vi.stubEnv("LLM_PROVIDER", "anthropic");
    vi.stubEnv("LLM_MODEL", "claude-haiku-5-5");
    const fetchMock = vi.fn<typeof fetch>(async () => Response.json(body));
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  };

  it("sends a Haiku 5.5 request and reads only the text blocks", async () => {
    const fetchMock = mockClaude({
      stop_reason: "end_turn",
      content: [{ type: "thinking", thinking: "", signature: "x" }, { type: "text", text: "The fee is ₹45,000." }],
    });
    expect(await ask("full stack fee?")).toEqual({ reply: "The fee is ₹45,000.", offerLead: false, mode: "ai" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("https://api.anthropic.com/v1/messages");
    expect(JSON.parse(String(init?.body))).toMatchObject({
      model: "claude-haiku-5-5",
      output_config: { effort: "low" },
      messages: [{ role: "user", content: "full stack fee?" }],
    });
  });

  it("falls back to demo answers when Claude refuses", async () => {
    mockClaude({ stop_reason: "refusal", content: [] });
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await ask("full stack fee?")).mode).toBe("demo");
  });
});
