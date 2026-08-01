/**
 * Perfil de preferencias semilla (versión 1). Es lo que el scorer LLM lee para
 * puntuar ofertas. El ciclo de feedback lo reescribe con el tiempo; esto es solo
 * el punto de partida genérico para reventa.
 */
export const seedProfileMarkdown = `# Perfil de preferencias — Reventa

## Objetivo
Encontrar ofertas con margen de reventa claro. Una oferta es buena si puedo
comprarla notablemente bajo el precio de mercado local y revenderla sin fricción.

## Señales positivas
- Precio bajo el percentil 25 de comparables de la misma categoría.
- Título honesto y descriptivo (marca, modelo, estado).
- Fotos reales del producto (no de catálogo ni stock).
- Vendedor con varios productos relacionados (oportunidad de lote).
- Artículos que rotan rápido: electrónica reciente, herramientas, bicicletas.

## Señales negativas (desconfianza)
- Precio "demasiado bueno" muy por debajo del mercado (posible estafa o defecto oculto).
- Solo fotos de catálogo o una imagen genérica.
- Descripción vaga o que evita mencionar el estado.
- Categorías de baja rotación o muy estacionales.

## Notas
> Esta sección la irá completando el sistema a partir de tu feedback.
> Los márgenes objetivo y umbrales de alerta NO van aquí: son datos
> estructurados y viven en la tabla \`alert_criteria\` (cada dato en un solo
> sitio). Este perfil es solo para criterios cualitativos.
`;
