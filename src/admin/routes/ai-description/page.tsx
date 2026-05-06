import { defineRouteConfig } from "@medusajs/admin-sdk"
import { useMutation } from "@tanstack/react-query"
import { sdk } from "../../lib/sdk"
import { useState, useEffect } from "react"
import { Container, Heading, Text, Button, Textarea, Input } from "@medusajs/ui"
import { Sparkles } from "@medusajs/icons"

const REVALIDATE_URL_KEY = "medusa-plugin-product-description-revalidate-url"

const AiDescriptionPage = () => {
  const [productId, setProductId] = useState("")
  const [productTitle, setProductTitle] = useState("")
  const [description, setDescription] = useState("")
  const [loading, setLoading] = useState(false)
  const [revalidateUrl, setRevalidateUrl] = useState("")

  useEffect(() => {
    const saved = localStorage.getItem(REVALIDATE_URL_KEY)
    if (saved) {
      setRevalidateUrl(saved)
    }
  }, [])

  const saveRevalidateUrl = (url: string) => {
    setRevalidateUrl(url)
    localStorage.setItem(REVALIDATE_URL_KEY, url)
  }

  const fetchProduct = useMutation({
    mutationFn: async () => {
      if (!productId) throw new Error("Se necesita el ID del producto")
      const { product } = await sdk.admin.product.retrieve(productId)
      return product
    },
    onSuccess: (product) => {
      setProductTitle(product.title || "")
      setDescription(product.description || "")
    },
    onError: (error: any) => {
      console.error("Error:", error)
      alert("Error al obtener producto: " + error.message)
    },
  })

  const generateDescription = useMutation({
    mutationFn: async () => {
      if (!productId || !productTitle) {
        throw new Error("Se necesita ID y título del producto")
      }
      const response = await fetch("/admin/ai-description", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          productId,
          productTitle,
        }),
      })
      if (!response.ok) {
        throw new Error(await response.text())
      }
      return await response.json() as { description: string }
    },
    onSuccess: ({ description }) => {
      setDescription(description)
    },
    onError: (error: any) => {
      console.error("Error:", error)
      alert("Error al generar: " + error.message)
    },
  })

  const updateDescription = useMutation({
    mutationFn: async (newDescription: string) => {
      await sdk.admin.product.update(productId, {
        description: newDescription,
      })
      if (revalidateUrl) {
        const response = await fetch(revalidateUrl)
        if (!response.ok) {
          throw new Error("Error al revalidar caché: " + response.status)
        }
      }
    },
    onSuccess: () => {
      alert("Descripción actualizada correctamente")
    },
    onError: (error: any) => {
      console.error("Error:", error)
      alert("Error al actualizar: " + error.message)
    },
  })

  const revalidateCache = useMutation({
    mutationFn: async () => {
      if (!revalidateUrl) throw new Error("URL de revalidación no configurada")
      const response = await fetch(revalidateUrl)
      if (!response.ok) {
        throw new Error("Error al revalidar caché: " + response.status)
      }
    },
    onSuccess: () => {
      alert("Caché del frontend revalidada correctamente")
    },
    onError: (error: any) => {
      console.error("Error:", error)
      alert("Error al revalidar caché: " + error.message)
    },
  })

  const handleFetchProduct = async () => {
    setLoading(true)
    try {
      await fetchProduct.mutateAsync()
    } finally {
      setLoading(false)
    }
  }

  const handleGenerate = async () => {
    setLoading(true)
    try {
      await generateDescription.mutateAsync()
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    if (!description.trim()) {
      alert("La descripción no puede estar vacía")
      return
    }
    setLoading(true)
    try {
      await updateDescription.mutateAsync(description)
    } finally {
      setLoading(false)
    }
  }

  const handleRevalidate = async () => {
    setLoading(true)
    try {
      await revalidateCache.mutateAsync()
    } finally {
      setLoading(false)
    }
  }

  return (
    <Container className="p-8 max-w-4xl">
      <Heading level="h1" className="mb-6">Generar Descripción con IA</Heading>

      <div className="space-y-4">
        <div>
          <Text size="small" weight="plus" className="mb-1 block">
            ID del Producto
          </Text>
          <div className="flex gap-2">
            <Input
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              placeholder="prod_xxxxx"
              className="flex-1"
            />
            <Button
              onClick={handleFetchProduct}
              disabled={loading || !productId}
              variant="secondary"
            >
              Obtener
            </Button>
          </div>
        </div>

        <div>
          <Text size="small" weight="plus" className="mb-1 block">
            Título del Producto
          </Text>
          <Input
            value={productTitle}
            onChange={(e) => setProductTitle(e.target.value)}
            placeholder="Nombre del producto"
          />
        </div>

        <div>
          <Text size="small" weight="plus" className="mb-1 block">
            Descripción
          </Text>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full h-60"
            placeholder="La descripción generada aparecerá aquí..."
          />
        </div>

        <div className="flex gap-2">
          <Button
            onClick={handleGenerate}
            disabled={loading || !productId || !productTitle}
            variant="secondary"
          >
            {loading ? "Generando..." : "Generar con IA"}
          </Button>

          <Button
            onClick={handleSave}
            disabled={loading || !productId}
            variant="primary"
          >
            {loading ? "Guardando..." : "Guardar"}
          </Button>
        </div>

        <div className="border-t pt-4 mt-6">
          <Heading level="h2" className="mb-4">Herramientas de Caché</Heading>
          <div className="mb-4">
            <Text size="small" weight="plus" className="mb-1 block">
              URL de revalidación (opcional)
            </Text>
            <Input
              value={revalidateUrl}
              onChange={(e) => saveRevalidateUrl(e.target.value)}
              placeholder="https://tufrontend.com/api/revalidate?tags=products"
              className="max-w-xl"
            />
            <Text size="xsmall" className="text-gray-500 mt-1">
              URL del endpoint de revalidación de caché de tu frontend. Se guarda en localStorage.
            </Text>
          </div>
          <Button
            onClick={handleRevalidate}
            disabled={loading || !revalidateUrl}
            variant="danger"
          >
            {loading ? "Revalidando..." : "Revalidar caché del frontend"}
          </Button>
        </div>
      </div>
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "IA Descripciones",
  icon: Sparkles,
})

export default AiDescriptionPage
