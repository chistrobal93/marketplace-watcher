import { describe, it, expect, vi, beforeEach } from "vitest";
import { OpenAICompatibleClient } from "../src/llm/client";

// Mock del SDK de OpenAI: capturamos las llamadas a chat.completions.create sin
// tocar la red. vi.hoisted comparte el mock con la factory (que se eleva arriba).
const { createMock } = vi.hoisted(() => ({ createMock: vi.fn() }));

vi.mock("openai", () => ({
  default: class {
    chat = { completions: { create: createMock } };
  },
}));

const baseOpts = { scoringModel: "modelo-scoring", feedbackModel: "modelo-feedback" };

describe("OpenAICompatibleClient", () => {
  beforeEach(() => {
    createMock.mockReset();
  });

  it("no está disponible sin API key", () => {
    const c = new OpenAICompatibleClient(baseOpts);
    expect(c.available).toBe(false);
    expect(c.models).toEqual({ scoring: "modelo-scoring", feedback: "modelo-feedback" });
  });

  it("complete() lanza si no hay API key", async () => {
    const c = new OpenAICompatibleClient(baseOpts);
    await expect(c.complete({ messages: [{ role: "user", content: "hola" }] })).rejects.toThrow(
      /LLM no configurado/,
    );
    expect(createMock).not.toHaveBeenCalled();
  });

  it("con API key: mapea texto y usage, y usa el modelo de scoring por defecto", async () => {
    createMock.mockResolvedValue({
      choices: [{ message: { content: "pong" } }],
      usage: { prompt_tokens: 5, completion_tokens: 1 },
    });
    const c = new OpenAICompatibleClient({ ...baseOpts, apiKey: "k", baseURL: "http://x" });
    expect(c.available).toBe(true);

    const res = await c.complete({ messages: [{ role: "user", content: "ping" }] });

    expect(res.text).toBe("pong");
    expect(res.model).toBe("modelo-scoring");
    expect(res.usage).toEqual({ promptTokens: 5, completionTokens: 1 });
    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "modelo-scoring",
        temperature: 0.2,
        messages: [{ role: "user", content: "ping" }],
      }),
    );
  });

  it("respeta el override de modelo y pide JSON cuando json=true", async () => {
    createMock.mockResolvedValue({ choices: [{ message: { content: "{}" } }] });
    const c = new OpenAICompatibleClient({ ...baseOpts, apiKey: "k" });

    await c.complete({ messages: [], model: "otro-modelo", json: true, maxTokens: 100 });

    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "otro-modelo",
        max_tokens: 100,
        response_format: { type: "json_object" },
      }),
    );
  });

  it("tolera una respuesta sin choices (texto vacío)", async () => {
    createMock.mockResolvedValue({ choices: [] });
    const c = new OpenAICompatibleClient({ ...baseOpts, apiKey: "k" });
    const res = await c.complete({ messages: [] });
    expect(res.text).toBe("");
  });
});
