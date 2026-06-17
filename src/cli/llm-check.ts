/**
 * Valida la configuración del LLM: muestra el proveedor/modelo resueltos y, si hay
 * credenciales, manda un prompt mínimo y muestra la respuesta. Sirve para probar
 * tu API key gratuita (Gemini/Groq) antes de cablear el scoring de Fase 2.
 *
 *   npm run llm:check
 */
import { llm } from "../llm/client";
import { env } from "../config/env";

async function main(): Promise<void> {
  console.log(`Proveedor (baseURL): ${env.LLM_BASE_URL}`);
  console.log(`Modelo de scoring:   ${llm.models.scoring}`);
  console.log(`Modelo de feedback:  ${llm.models.feedback}`);
  console.log(`Credenciales:        ${llm.available ? "presentes" : "AUSENTES (LLM_API_KEY vacío)"}`);

  if (!llm.available) {
    console.log("\nDefine LLM_API_KEY en tu .env para probar la conexión.");
    process.exitCode = 1;
    return;
  }

  console.log("\nEnviando prompt de prueba…");
  const res = await llm.complete({
    messages: [{ role: "user", content: "Responde únicamente con la palabra: pong" }],
    maxTokens: 16,
  });
  console.log(`Respuesta (${res.model}): ${res.text.trim()}`);
  if (res.usage?.promptTokens != null) {
    console.log(`Tokens: ${res.usage.promptTokens} in / ${res.usage.completionTokens ?? "?"} out`);
  }
  console.log("\n✅ LLM operativo.");
}

main().catch((err: unknown) => {
  console.error("\n❌ Falló la prueba del LLM:");
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
