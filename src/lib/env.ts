/**
 * Centralised, typed access to environment variables.
 * Never read `process.env` for configuration anywhere else.
 */

function bool(value: string | undefined, fallback = false): boolean {
  if (value === undefined || value === "") return fallback;
  return ["1", "true", "yes", "on"].includes(value.toLowerCase());
}

function num(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const AI_PROVIDERS = [
  "auto",
  "openai",
  "groq",
  "openrouter",
  "gemini",
  "anthropic",
  "mock",
] as const;

export type AiProviderName = (typeof AI_PROVIDERS)[number];

export const env = {
  get databaseUrl() {
    return process.env.DATABASE_URL ?? "";
  },
  get authSecret() {
    return (
      process.env.AUTH_SECRET ??
      "socialpilot-ai-development-secret-change-me-in-production"
    );
  },
  get redisUrl() {
    return (process.env.REDIS_URL ?? "").trim();
  },
  get aiProvider(): AiProviderName {
    const raw = (process.env.AI_PROVIDER ?? "auto").toLowerCase();
    return (AI_PROVIDERS as readonly string[]).includes(raw)
      ? (raw as AiProviderName)
      : "auto";
  },
  get aiApiKey() {
    return (process.env.AI_API_KEY ?? "").trim();
  },
  get aiModel() {
    return (process.env.AI_MODEL ?? "").trim();
  },
  get aiBaseUrl() {
    return (process.env.AI_BASE_URL ?? "").trim();
  },
  get aiTimeoutMs() {
    return num(process.env.AI_TIMEOUT_MS, 30_000);
  },
  get mockFailureRate() {
    return Math.min(1, Math.max(0, num(process.env.MOCK_FAILURE_RATE, 0.15)));
  },
  get workerPollMs() {
    return Math.max(2_000, num(process.env.WORKER_POLL_MS, 8_000));
  },
  get workerConcurrency() {
    return Math.max(1, num(process.env.WORKER_CONCURRENCY, 3));
  },
  get workerInProcess() {
    return bool(process.env.WORKER_IN_PROCESS, false);
  },
  get cronSecret() {
    return process.env.CRON_SECRET ?? "";
  },
  get appName() {
    return process.env.NEXT_PUBLIC_APP_NAME ?? "SocialPilot AI";
  },
  get isProduction() {
    return process.env.NODE_ENV === "production";
  },
  /** Returns the API key for a specific provider, falling back to AI_API_KEY. */
  keyFor(provider: Exclude<AiProviderName, "auto" | "mock">): string {
    const specific: Record<string, string | undefined> = {
      openai: process.env.OPENAI_API_KEY,
      groq: process.env.GROQ_API_KEY,
      openrouter: process.env.OPENROUTER_API_KEY,
      gemini: process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY,
      anthropic: process.env.ANTHROPIC_API_KEY,
    };
    return (specific[provider] ?? "").trim() || this.aiApiKey;
  },
} as const;

export function resolveProvider(): {
  provider: Exclude<AiProviderName, "auto">;
  apiKey: string;
  model: string;
  baseUrl: string;
} {
  let provider: Exclude<AiProviderName, "auto">;

  if (env.aiProvider === "auto") {
    if (env.keyFor("openai")) provider = "openai";
    else if (env.keyFor("groq")) provider = "groq";
    else if (env.keyFor("openrouter")) provider = "openrouter";
    else if (env.keyFor("gemini")) provider = "gemini";
    else if (env.keyFor("anthropic")) provider = "anthropic";
    else provider = "mock";
  } else {
    provider = env.aiProvider;
  }

  const apiKey = provider === "mock" ? "" : env.keyFor(provider);
  // If a provider was forced but has no key, degrade gracefully to the demo model.
  if (provider !== "mock" && !apiKey && !env.aiBaseUrl) {
    return {
      provider: "mock",
      apiKey: "",
      model: env.aiModel || "socialpilot-demo-v1",
      baseUrl: "",
    };
  }

  const defaults: Record<string, { model: string; baseUrl: string }> = {
    openai: { model: "gpt-4o-mini", baseUrl: "https://api.openai.com/v1" },
    groq: {
      model: "llama-3.3-70b-versatile",
      baseUrl: "https://api.groq.com/openai/v1",
    },
    openrouter: {
      model: "meta-llama/llama-3.3-70b-instruct",
      baseUrl: "https://openrouter.ai/api/v1",
    },
    gemini: {
      model: "gemini-2.0-flash",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    },
    anthropic: {
      model: "claude-3-5-haiku-latest",
      baseUrl: "https://api.anthropic.com/v1",
    },
    mock: { model: "socialpilot-demo-v1", baseUrl: "" },
  };

  return {
    provider,
    apiKey,
    model: env.aiModel || defaults[provider].model,
    baseUrl: env.aiBaseUrl || defaults[provider].baseUrl,
  };
}
