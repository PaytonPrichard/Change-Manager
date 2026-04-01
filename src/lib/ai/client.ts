import Anthropic from "@anthropic-ai/sdk";
import { APIError } from "@anthropic-ai/sdk";

const MODEL = "claude-sonnet-4-20250514";
const MAX_TOKENS = 8192;
const RETRY_DELAY_MS = 2000;

// Singleton client — reused across all calls in this server process.
let _client: Anthropic | null = null;

function getClient(): Anthropic {
  if (!_client) {
    _client = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY,
    });
  }
  return _client;
}

export interface CallClaudeOptions {
  /** Override max_tokens (default 8192). */
  maxTokens?: number;
  /** AbortSignal for cancellation. */
  signal?: AbortSignal;
}

export interface ClaudeResponse {
  content: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  model: string;
}

/**
 * Call Claude with a system + user prompt. Returns the text response
 * along with token usage and latency metadata.
 * Retries once on 429 (rate limit) or 500 (server error) after a 2s delay.
 */
export async function callClaude(
  system: string,
  user: string,
  options?: CallClaudeOptions
): Promise<ClaudeResponse> {
  const client = getClient();
  const maxTokens = options?.maxTokens ?? MAX_TOKENS;

  async function attempt(): Promise<ClaudeResponse> {
    const startMs = Date.now();

    const response = await client.messages.create(
      {
        model: MODEL,
        max_tokens: maxTokens,
        system,
        messages: [{ role: "user", content: user }],
      },
      options?.signal ? { signal: options.signal } : undefined
    );

    const latencyMs = Date.now() - startMs;
    const { input_tokens, output_tokens } = response.usage;

    console.log(
      `[ai] model=${MODEL} input=${input_tokens} output=${output_tokens} total=${input_tokens + output_tokens} latency=${latencyMs}ms`
    );

    // Extract text from the response
    const textBlock = response.content.find((b) => b.type === "text");
    if (!textBlock || textBlock.type !== "text") {
      throw new Error("Claude returned no text content");
    }

    return {
      content: textBlock.text,
      inputTokens: input_tokens,
      outputTokens: output_tokens,
      latencyMs,
      model: MODEL,
    };
  }

  try {
    return await attempt();
  } catch (err) {
    // Retry once on rate limit or server errors
    if (err instanceof APIError && (err.status === 429 || err.status === 500)) {
      console.warn(
        `[ai] Retrying after ${err.status} error (waiting ${RETRY_DELAY_MS}ms)...`
      );
      await sleep(RETRY_DELAY_MS);
      return await attempt();
    }
    throw err;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
