import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import OpenAI from "openai"

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || ""
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || "google/gemma-3-12b-it:free"
const OPENROUTER_SITE_URL = process.env.OPENROUTER_SITE_URL || ""
const OPENROUTER_APP_NAME = process.env.OPENROUTER_APP_NAME || "Medusa Admin"
const AI_CATEGORY_PROMPT = process.env.AI_CATEGORY_PROMPT || `
Escribe una descripcion breve, natural y optimizada para SEO en Markdown sobre la categoria **{categoryName}**.
Incluye 2-4 emojis pertinentes (sin abusar).

Requisitos:
- 90-140 palabras.
- Tono cercano, profesional y claro.
- Nada de instrucciones meta ni disculpas; texto final listo para publicar.
`

const openrouter = new OpenAI({
  apiKey: OPENROUTER_API_KEY,
  baseURL: "https://openrouter.ai/api/v1",
  ...(OPENROUTER_SITE_URL || OPENROUTER_APP_NAME
    ? {
        defaultHeaders: {
          ...(OPENROUTER_SITE_URL ? { "HTTP-Referer": OPENROUTER_SITE_URL } : {}),
          ...(OPENROUTER_APP_NAME ? { "X-Title": OPENROUTER_APP_NAME } : {}),
        },
      }
    : {}),
})

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse
) {
  const { categoryId, categoryName, relatedCategories } = req.body as {
    categoryId: string
    categoryName: string
    relatedCategories?: string[]
  }

  if (!categoryId || !categoryName) {
    res.status(400).json({ error: "categoryId y categoryName son requeridos" })
    return
  }

  if (!OPENROUTER_API_KEY) {
    res.status(500).json({ error: "OPENROUTER_API_KEY no configurada" })
    return
  }

  try {
    let prompt = AI_CATEGORY_PROMPT.replace("{categoryName}", categoryName)

    if (relatedCategories && relatedCategories.length > 0) {
      prompt += `\n\nCategorias relacionadas (contexto): ${relatedCategories.join(", ")}`
    }

    const completion = await openrouter.chat.completions.create({
      model: OPENROUTER_MODEL,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.7,
    })

    const content = completion.choices?.[0]?.message?.content

    if (!content) {
      res.status(500).json({ error: "No se pudo generar la descripcion" })
      return
    }

    const dateStr = new Date().toLocaleDateString("es-ES")
    const descriptionWithDate = `${content}\n\n*Descripcion actualizada el ${dateStr}*`

    res.json({ description: descriptionWithDate })
  } catch (error: any) {
    console.error("Error generando descripcion de categoria:", error)
    res.status(500).json({ error: error.message || "Error al generar descripcion" })
  }
}
