import { defineRouteConfig } from "@medusajs/admin-sdk"
import { useMutation, useQuery } from "@tanstack/react-query"
import { sdk } from "../../lib/sdk"
import { useState } from "react"
import { Container, Heading, Text, Button, Textarea, Input, Badge } from "@medusajs/ui"
import { Sparkles } from "@medusajs/icons"

type ProgressInfo = {
  current: number
  total: number
  status: "idle" | "running" | "done"
}

const AiDescriptionPage = () => {
  // --- Producto individual ---
  const [prodId, setProdId] = useState("")
  const [prodTitle, setProdTitle] = useState("")
  const [prodDescription, setProdDescription] = useState("")
  const [prodLoading, setProdLoading] = useState(false)
  const [prodMessage, setProdMessage] = useState("")

  // --- Categoria individual ---
  const [catId, setCatId] = useState("")
  const [catName, setCatName] = useState("")
  const [catDescription, setCatDescription] = useState("")
  const [catLoading, setCatLoading] = useState(false)
  const [catMessage, setCatMessage] = useState("")

  // --- Batch ---
  const [batchWarning, setBatchWarning] = useState(false)
  const [batchProgress, setBatchProgress] = useState<ProgressInfo>({ current: 0, total: 0, status: "idle" })
  const [batchMessage, setBatchMessage] = useState("")

  // --- Cache ---
  const [cacheMessage, setCacheMessage] = useState("")
  const [cacheLoading, setCacheLoading] = useState(false)

  // ─── PRODUCTO INDIVIDUAL ───

  const fetchProduct = useMutation({
    mutationFn: async () => {
      if (!prodId) throw new Error("Se necesita el ID del producto")
      const { product } = await sdk.admin.product.retrieve(prodId)
      return product
    },
    onSuccess: (product) => {
      setProdTitle(product.title || "")
      setProdDescription(product.description || "")
      setProdMessage("")
    },
    onError: (error: any) => {
      setProdMessage("Error: " + error.message)
    },
  })

  const generateProductDescription = useMutation({
    mutationFn: async () => {
      if (!prodId || !prodTitle) throw new Error("Se necesita ID y titulo")
      const response = await fetch("/admin/ai-description", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: prodId, productTitle: prodTitle }),
      })
      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.error || "Error al generar")
      }
      return await response.json() as { description: string }
    },
    onSuccess: ({ description }) => {
      setProdDescription(description)
      setProdMessage("Descripcion generada. Revisala y guardala.")
    },
    onError: (error: any) => {
      setProdMessage("Error: " + error.message)
    },
  })

  const saveProductDescription = useMutation({
    mutationFn: async () => {
      if (!prodDescription.trim()) throw new Error("La descripcion esta vacia")
      await sdk.admin.product.update(prodId, { description: prodDescription })
    },
    onSuccess: () => {
      setProdMessage("Descripcion guardada correctamente")
    },
    onError: (error: any) => {
      setProdMessage("Error: " + error.message)
    },
  })

  // ─── CATEGORIA INDIVIDUAL ───

  const fetchCategory = useMutation({
    mutationFn: async () => {
      if (!catId) throw new Error("Se necesita el ID de la categoria")
      const { product_category } = await sdk.admin.productCategory.retrieve(catId)
      return product_category
    },
    onSuccess: (category) => {
      setCatName(category.name || "")
      setCatDescription((category as any).description || "")
      setCatMessage("")
    },
    onError: (error: any) => {
      setCatMessage("Error: " + error.message)
    },
  })

  const generateCategoryDescription = useMutation({
    mutationFn: async () => {
      if (!catId || !catName) throw new Error("Se necesita ID y nombre de categoria")

      let related: string[] = []
      try {
        const { product_category } = await sdk.admin.productCategory.retrieve(catId, {
          fields: ["parent_id", "rank"],
        })
        if (product_category.parent_id) {
          const { product_categories } = await sdk.admin.productCategory.list({
            parent_id: product_category.parent_id,
            fields: ["name"],
          })
          related = product_categories
            .filter((c: any) => c.id !== catId)
            .map((c: any) => c.name)
        }
      } catch (e) {
        console.warn("No se pudieron obtener categorias relacionadas:", e)
      }

      const response = await fetch("/admin/ai-category-description", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categoryId: catId, categoryName: catName, relatedCategories: related }),
      })
      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.error || "Error al generar")
      }
      return await response.json() as { description: string }
    },
    onSuccess: ({ description }) => {
      setCatDescription(description)
      setCatMessage("Descripcion generada. Revisala y guardala.")
    },
    onError: (error: any) => {
      setCatMessage("Error: " + error.message)
    },
  })

  const saveCategoryDescription = useMutation({
    mutationFn: async () => {
      if (!catDescription.trim()) throw new Error("La descripcion esta vacia")
      await sdk.admin.productCategory.update(catId, { description: catDescription })
    },
    onSuccess: () => {
      setCatMessage("Descripcion guardada correctamente")
    },
    onError: (error: any) => {
      setCatMessage("Error: " + error.message)
    },
  })

  // ─── BATCH: GENERAR TODOS ───

  const doBatchProducts = async () => {
    setBatchWarning(false)
    setBatchProgress({ current: 0, total: 0, status: "running" })
    setBatchMessage("")

    try {
      const { products } = await sdk.admin.product.list({ limit: 1000 })
      const items = products.filter((p: any) => p.title)
      const total = items.length

      setBatchProgress({ current: 0, total, status: "running" })

      for (let i = 0; i < items.length; i++) {
        const p = items[i]
        setBatchProgress({ current: i + 1, total, status: "running" })

        try {
          const res = await fetch("/admin/ai-description", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ productId: p.id, productTitle: p.title }),
          })
          if (!res.ok) {
            const err = await res.json()
            throw new Error(err.error || "Error")
          }
          const { description } = await res.json()
          await sdk.admin.product.update(p.id, { description })

          // Pequena pausa para no saturar la API
          await new Promise((r) => setTimeout(r, 500))
        } catch (e: any) {
          console.warn(`Fallo producto ${p.id}: ${e.message}`)
          continue
        }
      }

      setBatchProgress({ current: total, total, status: "done" })
      setBatchMessage(`Completado: ${total} productos procesados.`)
    } catch (e: any) {
      setBatchProgress({ current: 0, total: 0, status: "idle" })
      setBatchMessage("Error: " + e.message)
    }
  }

  const doBatchCategories = async () => {
    setBatchWarning(false)
    setBatchProgress({ current: 0, total: 0, status: "running" })
    setBatchMessage("")

    try {
      const { product_categories } = await sdk.admin.productCategory.list({ limit: 1000 })
      const items = product_categories.filter((c: any) => c.name)
      const total = items.length

      setBatchProgress({ current: 0, total, status: "running" })

      for (let i = 0; i < items.length; i++) {
        const c = items[i]
        setBatchProgress({ current: i + 1, total, status: "running" })

        try {
          let related: string[] = []
          try {
            const { product_category } = await sdk.admin.productCategory.retrieve(c.id, {
              fields: ["parent_id"],
            })
            if (product_category.parent_id) {
              const { product_categories } = await sdk.admin.productCategory.list({
                parent_id: product_category.parent_id,
                fields: ["name"],
              })
              related = product_categories
                .filter((s: any) => s.id !== c.id)
                .map((s: any) => s.name)
            }
          } catch {}

          const res = await fetch("/admin/ai-category-description", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ categoryId: c.id, categoryName: c.name, relatedCategories: related }),
          })
          if (!res.ok) {
            const err = await res.json()
            throw new Error(err.error || "Error")
          }
          const { description } = await res.json()
          await sdk.admin.productCategory.update(c.id, { description })

          // Pequena pausa para no saturar la API
          await new Promise((r) => setTimeout(r, 500))
        } catch (e: any) {
          console.warn(`Fallo categoria ${c.id}: ${e.message}`)
          continue
        }
      }

      setBatchProgress({ current: total, total, status: "done" })
      setBatchMessage(`Completado: ${total} categorias procesadas.`)
    } catch (e: any) {
      setBatchProgress({ current: 0, total: 0, status: "idle" })
      setBatchMessage("Error: " + e.message)
    }
  }

  // ─── CACHE ───

  const doRevalidate = async (tags: string) => {
    setCacheLoading(true)
    setCacheMessage("")
    try {
      const response = await fetch("/admin/revalidate-cache", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tags }),
      })
      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.error || "Error al revalidar")
      }
      setCacheMessage(`Cache revalidada: ${tags}`)
    } catch (e: any) {
      setCacheMessage("Error: " + e.message)
    } finally {
      setCacheLoading(false)
    }
  }

  // ─── HANDLERS ───

  const handleFetchProduct = async () => {
    setProdLoading(true); setProdMessage("")
    try { await fetchProduct.mutateAsync() } finally { setProdLoading(false) }
  }
  const handleGenerateProduct = async () => {
    setProdLoading(true); setProdMessage("")
    try { await generateProductDescription.mutateAsync() } finally { setProdLoading(false) }
  }
  const handleSaveProduct = async () => {
    setProdLoading(true); setProdMessage("")
    try { await saveProductDescription.mutateAsync() } finally { setProdLoading(false) }
  }

  const handleFetchCategory = async () => {
    setCatLoading(true); setCatMessage("")
    try { await fetchCategory.mutateAsync() } finally { setCatLoading(false) }
  }
  const handleGenerateCategory = async () => {
    setCatLoading(true); setCatMessage("")
    try { await generateCategoryDescription.mutateAsync() } finally { setCatLoading(false) }
  }
  const handleSaveCategory = async () => {
    setCatLoading(true); setCatMessage("")
    try { await saveCategoryDescription.mutateAsync() } finally { setCatLoading(false) }
  }

  // ─── RENDER ───

  return (
    <Container className="p-8 max-w-4xl space-y-8">
      <Heading level="h1">Generar Descripcion con IA</Heading>

      {/* ─────── PRODUCTO INDIVIDUAL ─────── */}
      <div className="border rounded-lg p-6 space-y-4">
        <Heading level="h2">Producto individual</Heading>

        {prodMessage && (
          <Badge color={prodMessage.startsWith("Error") ? "red" : "green"}>{prodMessage}</Badge>
        )}

        <div className="flex gap-2">
          <Input value={prodId} onChange={(e) => setProdId(e.target.value)} placeholder="prod_xxxxx" className="flex-1" />
          <Button onClick={handleFetchProduct} disabled={prodLoading || !prodId} variant="secondary">Obtener</Button>
        </div>
        <Input value={prodTitle} onChange={(e) => setProdTitle(e.target.value)} placeholder="Nombre del producto" />
        <Textarea value={prodDescription} onChange={(e) => setProdDescription(e.target.value)} className="w-full h-40" placeholder="Descripcion..." />
        <div className="flex gap-2">
          <Button onClick={handleGenerateProduct} disabled={prodLoading || !prodId || !prodTitle} variant="secondary">
            {prodLoading ? "Generando..." : "Generar con IA"}
          </Button>
          <Button onClick={handleSaveProduct} disabled={prodLoading || !prodId || !prodDescription.trim()} variant="primary">
            Guardar
          </Button>
        </div>
      </div>

      {/* ─────── CATEGORIA INDIVIDUAL ─────── */}
      <div className="border rounded-lg p-6 space-y-4">
        <Heading level="h2">Categoria individual</Heading>

        {catMessage && (
          <Badge color={catMessage.startsWith("Error") ? "red" : "green"}>{catMessage}</Badge>
        )}

        <div className="flex gap-2">
          <Input value={catId} onChange={(e) => setCatId(e.target.value)} placeholder="pcat_xxxxx" className="flex-1" />
          <Button onClick={handleFetchCategory} disabled={catLoading || !catId} variant="secondary">Obtener</Button>
        </div>
        <Input value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="Nombre de la categoria" />
        <Textarea value={catDescription} onChange={(e) => setCatDescription(e.target.value)} className="w-full h-40" placeholder="Descripcion..." />
        <div className="flex gap-2">
          <Button onClick={handleGenerateCategory} disabled={catLoading || !catId || !catName} variant="secondary">
            {catLoading ? "Generando..." : "Generar con IA"}
          </Button>
          <Button onClick={handleSaveCategory} disabled={catLoading || !catId || !catDescription.trim()} variant="primary">
            Guardar
          </Button>
        </div>
      </div>

      {/* ─────── BATCH ─────── */}
      <div className="border rounded-lg p-6 space-y-4">
        <Heading level="h2">Generar en lote</Heading>

        <div className="bg-amber-50 border border-amber-300 rounded p-4">
          <Text size="small" className="text-amber-800">
            ADVERTENCIA: Esta operacion llamara a la API de OpenRouter para CADA producto o categoria.
            Esto puede tener un COSTE ELEVADO en creditos de tu API key.
            Usalo con precaucion.
          </Text>
        </div>

        {batchMessage && (
          <Badge color={batchMessage.startsWith("Error") ? "red" : "green"}>{batchMessage}</Badge>
        )}

        {batchProgress.status === "running" && (
          <div className="space-y-2">
            <Text size="small">Progreso: {batchProgress.current} / {batchProgress.total}</Text>
            <div className="w-full bg-gray-200 rounded h-2">
              <div
                className="bg-blue-600 h-2 rounded transition-all"
                style={{ width: `${batchProgress.total > 0 ? (batchProgress.current / batchProgress.total) * 100 : 0}%` }}
              />
            </div>
          </div>
        )}

        {batchProgress.status === "done" && (
          <Badge color="green">{batchMessage}</Badge>
        )}

        {!batchWarning ? (
          <div className="flex gap-2 flex-wrap">
            <Button
              onClick={() => setBatchWarning(true)}
              disabled={batchProgress.status === "running"}
              variant="danger"
            >
              Generar TODOS los productos
            </Button>
            <Button
              onClick={() => setBatchWarning(true)}
              disabled={batchProgress.status === "running"}
              variant="danger"
            >
              Generar TODAS las categorias
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <Text size="small" weight="plus" className="text-red-600">
              Estas seguro? Esta operacion puede consumir muchos creditos de tu API key de OpenRouter.
            </Text>
            <div className="flex gap-2">
              <Button onClick={doBatchProducts} disabled={batchProgress.status === "running"} variant="danger">
                Si, generar productos
              </Button>
              <Button onClick={doBatchCategories} disabled={batchProgress.status === "running"} variant="danger">
                Si, generar categorias
              </Button>
              <Button onClick={() => setBatchWarning(false)} variant="secondary">
                Cancelar
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* ─────── CACHE ─────── */}
      <div className="border rounded-lg p-6 space-y-4">
        <Heading level="h2">Herramientas de Cache</Heading>

        <Text size="small" className="text-gray-500">
          Requiere la variable de entorno <code>STOREFRONT_URL</code> configurada en tu backend.
        </Text>

        {cacheMessage && (
          <Badge color={cacheMessage.startsWith("Error") ? "red" : "green"}>{cacheMessage}</Badge>
        )}

        <div className="flex gap-2 flex-wrap">
          <Button onClick={() => doRevalidate("products")} disabled={cacheLoading} variant="secondary">
            {cacheLoading ? "..." : "Revalidar productos"}
          </Button>
          <Button onClick={() => doRevalidate("product_categories")} disabled={cacheLoading} variant="secondary">
            {cacheLoading ? "..." : "Revalidar categorias"}
          </Button>
          <Button onClick={async () => { await doRevalidate("products"); await doRevalidate("product_categories") }} disabled={cacheLoading} variant="secondary">
            {cacheLoading ? "..." : "Revalidar TODO"}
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
