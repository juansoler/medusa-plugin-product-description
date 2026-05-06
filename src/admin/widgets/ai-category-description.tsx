import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { useMutation } from "@tanstack/react-query"
import { sdk } from "../lib/sdk"
import { useState } from "react"
import { Button, Textarea, Text, Container, Heading } from "@medusajs/ui"

type CategoryData = {
  id: string
  name: string
  description?: string
}

const AiCategoryWidget = ({ data }: { data?: CategoryData }) => {
  const categoryId = data?.id || ""
  const categoryName = data?.name || ""
  const [description, setDescription] = useState(data?.description || "")
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState("")

  const generateDescription = useMutation({
    mutationFn: async () => {
      if (!categoryId || !categoryName) {
        throw new Error("No se pudo obtener la categoria")
      }

      let relatedCategories: string[] = []
      try {
        const { product_category } = await sdk.admin.productCategory.retrieve(
          categoryId,
          { fields: ["parent_id", "rank"] }
        )
        if (product_category.parent_id) {
          const { product_categories } = await sdk.admin.productCategory.list({
            parent_id: product_category.parent_id,
            fields: ["name"],
          })
          relatedCategories = product_categories
            .filter((c: any) => c.id !== categoryId)
            .map((c: any) => c.name)
        }
      } catch (e) {
        console.warn("No se pudieron obtener categorias relacionadas:", e)
      }

      const response = await fetch("/admin/ai-category-description", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categoryId, categoryName, relatedCategories }),
      })
      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.error || "Error al generar")
      }
      return await response.json() as { description: string }
    },
    onSuccess: ({ description: desc }) => {
      setDescription(desc)
      setMessage("Descripcion generada. Revisala y guardala.")
    },
    onError: (error: any) => {
      setMessage("Error: " + error.message)
    },
  })

  const saveDescription = useMutation({
    mutationFn: async () => {
      if (!description.trim()) throw new Error("La descripcion esta vacia")
      await sdk.admin.productCategory.update(categoryId, { description })
    },
    onSuccess: () => {
      setMessage("Descripcion guardada correctamente")
    },
    onError: (error: any) => {
      setMessage("Error al guardar: " + error.message)
    },
  })

  const revalidateCache = useMutation({
    mutationFn: async () => {
      const response = await fetch("/admin/revalidate-cache", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tags: "product_categories" }),
      })
      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.error || "Error al revalidar")
      }
    },
    onSuccess: () => {
      setMessage("Cache revalidada correctamente")
    },
    onError: (error: any) => {
      setMessage("Error al revalidar: " + error.message)
    },
  })

  const handleGenerate = async () => {
    setLoading(true)
    setMessage("")
    try {
      await generateDescription.mutateAsync()
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    setLoading(true)
    setMessage("")
    try {
      await saveDescription.mutateAsync()
    } finally {
      setLoading(false)
    }
  }

  const handleRevalidate = async () => {
    setLoading(true)
    setMessage("")
    try {
      await revalidateCache.mutateAsync()
    } finally {
      setLoading(false)
    }
  }

  if (!categoryId) return null

  return (
    <Container className="mt-4">
      <Heading level="h2" className="mb-4">Generar Descripcion de Categoria con IA</Heading>

      {message && (
        <Text
          size="small"
          className={`mb-3 ${message.startsWith("Error") ? "text-red-600" : "text-green-600"}`}
        >
          {message}
        </Text>
      )}

      <Textarea
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        className="w-full h-40 mb-4"
        placeholder="La descripcion generada aparecera aqui..."
      />

      <div className="flex gap-2">
        <Button
          onClick={handleGenerate}
          disabled={loading}
          variant="secondary"
        >
          {loading ? "Generando..." : "Generar con IA"}
        </Button>

        <Button
          onClick={handleSave}
          disabled={loading || !description.trim()}
          variant="primary"
        >
          {loading ? "Guardando..." : "Guardar"}
        </Button>

        <Button
          onClick={handleRevalidate}
          disabled={loading}
          variant="danger"
        >
          Revalidar cache
        </Button>
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "product_category.details.after",
})

export default AiCategoryWidget
