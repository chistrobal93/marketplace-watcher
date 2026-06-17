import OpenAI from "openai";
import { env } from "../config/env";
import { child } from "../logger";
import type { LLMClient, LLMCompleteOptions, LLMResult } from "./types";

const log = child("llm");

export interface LLMClientOptions {
  apiKey?: string;
  baseURL?: string;
  scoringModel: string;
  feedbackModel: string;
}

/**
 * Implementación sobre el SDK de OpenAI apuntando a cualquier endpoint compatible
 * (Gemini, Groq, Cerebras, Claude…) vía `baseURL`. Sin credenciales queda en modo
 * "no disponible" y `complete()` lanza, para que el llamador use su fallback
 * (p. ej. el scorer heurístico). Ver `./types.ts`.
 */
export class OpenAICompatibleClient implements LLMClient {
  readonly available: boolean;
  readonly models: { scoring: string; feedback: string };
  private readonly client: OpenAI | null;

  constructor(opts: LLMClientOptions) {
    this.available = Boolean(opts.apiKey);
    this.models = { scoring: opts.scoringModel, feedback: opts.feedbackModel };
    this.client = opts.apiKey
      ? new OpenAI({ apiKey: opts.apiKey, baseURL: opts.baseURL })
      : null;
    if (!this.available) {
      log.warn("LLM sin credenciales (LLM_API_KEY vacío): se usará el fallback heurístico");
    }
  }

  async complete(opts: LLMCompleteOptions): Promise<LLMResult> {
    if (!this.client) {
      throw new Error("LLM no configurado: define LLM_API_KEY (y LLM_BASE_URL) en el .env");
    }
    const model = opts.model ?? this.models.scoring;
    const res = await this.client.chat.completions.create({
      model,
      messages: opts.messages,
      temperature: opts.temperature ?? 0.2,
      ...(opts.maxTokens != null ? { max_tokens: opts.maxTokens } : {}),
      ...(opts.json ? { response_format: { type: "json_object" } } : {}),
    });
    const text = res.choices[0]?.message?.content ?? "";
    return {
      text,
      model,
      usage: {
        promptTokens: res.usage?.prompt_tokens,
        completionTokens: res.usage?.completion_tokens,
      },
    };
  }
}

export function createLLMClient(): LLMClient {
  return new OpenAICompatibleClient({
    apiKey: env.LLM_API_KEY,
    baseURL: env.LLM_BASE_URL,
    scoringModel: env.LLM_SCORING_MODEL,
    feedbackModel: env.LLM_FEEDBACK_MODEL,
  });
}

/** Cliente compartido para el resto de la app. */
export const llm = createLLMClient();
