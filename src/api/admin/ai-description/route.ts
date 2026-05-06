import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import OpenAI from "openai"

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || ""
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || "google/gemma-3-12b-it:free"
const OPENROUTER_SITE_URL = process.env.OPENROUTER_SITE_URL || ""
const OPENROUTER_APP_NAME = process.env.OPENROUTER_APP_NAME || "Medusa Admin"
const AI_DESCRIPTION_PROMPT = process.env.AI_DESCRIPTION_PROMPT || `
Genera una descripción atractiva, natural y optimizada para SEO sobre el producto "{productTitle}".
Debe parecer redactada por un humano y no mostrar rastros de IA.
Incluye iconos emoji de forma moderada y utiliza formato en Markdown.

La descripción debe estar lista para publicarse directamente, sin frases introductorias, anotaciones ni indicaciones.
90-140 palabras.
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
  const { productId, productTitle } = req.body as {
    productId: string
    productTitle: string
  }

  if (!productId || !productTitle) {
    res.status(400).json({ error: "productId y productTitle son requeridos" })
    return
  }

  if (!OPENROUTER_API_KEY) {
    res.status(500).json({ error: "OPENROUTER_API_KEY no configurada" })
    return
  }

  try {
    const prompt = AI_DESCRIPTION_PROMPT.replace("{productTitle}", productTitle)

    const completion = await openrouter.chat.completions.create({
      model: OPENROUTER_MODEL,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.7,
    })

    const content = completion.choices?.[0]?.message?.content

    if (!content) {
      res.status(500).json({ error: "No se pudo generar la descripción" })
      return
    }

    const dateStr = new Date().toLocaleDateString("es-ES")
    const descriptionWithDate = `${content}\n\n*Descripción actualizada el ${dateStr}*`

    res.json({ description: descriptionWithDate })
  } catch (error: any) {
    console.error("Error generando descripción:", error)
    res.status(500).json({ error: error.message || "Error al generar descripción" })
  }
}
