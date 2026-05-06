import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

const STOREFRONT_URL = process.env.STOREFRONT_URL || ""

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse
) {
  const { tags } = req.body as { tags?: string }

  if (!STOREFRONT_URL) {
    res.status(500).json({ error: "STOREFRONT_URL no configurada en variables de entorno" })
    return
  }

  if (!tags) {
    res.status(400).json({ error: "tags es requerido (ej: products, product_categories)" })
    return
  }

  try {
    const url = `${STOREFRONT_URL}/api/revalidate?tags=${encodeURIComponent(tags)}`
    const response = await fetch(url)

    if (!response.ok) {
      const text = await response.text()
      res.status(response.status).json({ error: `Error del storefront (${response.status}): ${text}` })
      return
    }

    const data = await response.json()
    res.json({ revalidated: true, tags, storefrontResponse: data })
  } catch (error: any) {
    console.error("Error revalidando cache:", error)
    res.status(500).json({ error: error.message || "Error al revalidar cache" })
  }
}
