/**
 * Capa de abstracción de LLM, agnóstica al proveedor.
 *
 * Todos los proveedores que usamos (Gemini, Groq, Cerebras, Claude…) exponen un
 * endpoint compatible con la API de OpenAI, así que una sola implementación
 * (cliente `openai` con `baseURL` configurable) sirve para todos. Cambiar de
 * modelo = cambiar `LLM_BASE_URL` + `LLM_API_KEY` + `LLM_*_MODEL` en el `.env`,
 * sin tocar código. Ver `./client.ts`.
 */

export type LLMRole = "system" | "user" | "assistant";

export interface LLMMessage {
  role: LLMRole;
  content: string;
}

export interface LLMCompleteOptions {
  messages: LLMMessage[];
  /** Override del modelo; por defecto usa el modelo de scoring del entorno. */
  model?: string;
  /** 0 = determinista. Por defecto 0.2 (respuestas estables para scoring). */
  temperature?: number;
  maxTokens?: number;
  /** Pide al proveedor que la respuesta sea un objeto JSON válido. */
  json?: boolean;
}

export interface LLMUsage {
  promptTokens?: number;
  completionTokens?: number;
}

export interface LLMResult {
  text: string;
  /** Modelo que efectivamente respondió. */
  model: string;
  usage?: LLMUsage;
}

export interface LLMClient {
  /** `true` si hay credenciales configuradas (`LLM_API_KEY` presente). */
  readonly available: boolean;
  /** Modelos por defecto resueltos del entorno (para logging/diagnóstico). */
  readonly models: { scoring: string; feedback: string };
  /** Lanza si no hay credenciales: el llamador debe usar su fallback. */
  complete(opts: LLMCompleteOptions): Promise<LLMResult>;
}
