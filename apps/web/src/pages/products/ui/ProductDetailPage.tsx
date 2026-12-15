import { useMemo } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { kinetApi, type FootwearCategory } from '@/shared/api'
import { CATEGORY_LABELS, CHANNEL_LABELS, formatSoles } from '@/shared/lib'
import { FootwearGlyph, ProvenanceTag } from '@/shared/ui'

export function ProductDetailPage() {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const queryClient = useQueryClient()
  const productsQuery = useQuery({ queryKey: ['products'], queryFn: kinetApi.listProducts })
  const product = useMemo(() => productsQuery.data?.find((item) => item.id === id) ?? null, [id, productsQuery.data])
  const duplicateMutation = useMutation({ mutationFn: kinetApi.duplicateProduct, onSuccess: () => queryClient.invalidateQueries({ queryKey: ['products'] }) })
  const archiveMutation = useMutation({
    mutationFn: kinetApi.archiveProduct,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['products'] })
      navigate('/productos')
    },
  })
  const currentIds = (params.get('ids') ?? '').split(',').filter(Boolean)
  const returnTo = (location.state as { from?: string } | null)?.from ?? '/productos'

  if (productsQuery.isPending) return <p role="status" className="py-12 text-sm text-ink-muted">Cargando producto…</p>
  if (productsQuery.isError) return <section className="py-8"><h1 className="text-lg font-semibold">No se pudo cargar el producto</h1><p className="mt-2 text-sm text-ink-muted">Revisa la conexión con el backend y vuelve a intentarlo.</p><Link to="/productos" className="mt-4 inline-block underline">Volver al catálogo</Link></section>
  if (!product) return <section className="py-8"><h1 className="text-lg font-semibold">Producto no disponible</h1><p className="mt-2 text-sm text-ink-muted">El identificador no coincide con un producto del catálogo.</p><Link to="/productos" className="mt-4 inline-block underline">Volver al catálogo</Link></section>

  const addToComparison = () => {
    const next = currentIds.includes(product.id) ? currentIds : [...currentIds, product.id].slice(-4)
    setParams({ ids: next.join(',') })
  }

  return (
    <div className="flex flex-col gap-5">
      <Link to={returnTo} className="w-fit text-sm text-data-cobalt underline underline-offset-2">← Volver al catálogo</Link>
      <div className="grid gap-6 lg:grid-cols-[minmax(280px,0.9fr)_minmax(0,1.1fr)]">
        <div className="flex min-h-72 items-center justify-center border border-rule bg-surface p-8"><FootwearGlyph category={product.categoria as FootwearCategory} className="h-56 w-full max-w-md text-stage" /></div>
        <section className="flex flex-col gap-5">
          <div><ProvenanceTag kind="sintetico" detail="Producto experimental" /><h1 className="mt-3 font-display text-2xl font-semibold">{product.nombre}</h1><p className="mt-1 text-sm text-ink-muted">{CATEGORY_LABELS[product.categoria]} · {product.marca}</p></div>
          <div className="flex flex-wrap gap-x-8 gap-y-3 border-y border-rule py-4 text-sm"><p><span className="block text-xs text-ink-muted">Precio</span><strong className="font-data">{formatSoles(product.precio)}</strong></p><p><span className="block text-xs text-ink-muted">Costo unitario</span><strong className="font-data">{formatSoles(product.costo_unitario)}</strong></p><p><span className="block text-xs text-ink-muted">Margen bruto</span><strong className="font-data">{formatSoles(product.precio - product.costo_unitario)} ({Math.round(((product.precio - product.costo_unitario) / product.precio) * 100)}%)</strong></p></div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <div><dt className="text-xs text-ink-muted">Material</dt><dd>{product.material}</dd></div><div><dt className="text-xs text-ink-muted">Color</dt><dd>{product.color}</dd></div>
            <div><dt className="text-xs text-ink-muted">Tallas</dt><dd>{product.tallas_disponibles.join(', ')}</dd></div><div><dt className="text-xs text-ink-muted">Canal</dt><dd>{CHANNEL_LABELS[product.canal]}</dd></div>
            <div><dt className="text-xs text-ink-muted">Temporada</dt><dd>{product.temporada.replaceAll('_', ' ')}</dd></div>
            {([['Comodidad', product.comodidad], ['Durabilidad', product.durabilidad], ['Estética', product.estetica], ['Resistencia', product.resistencia], ['Sostenibilidad', product.sostenibilidad]] as const).map(([label, value]) => <div key={label}><dt className="text-xs text-ink-muted">{label}</dt><dd className="font-data">{Math.round(value * 100)} / 100</dd></div>)}
          </dl>
          <div className="flex flex-wrap gap-2 border-t border-rule pt-4">
            <Link to={`/productos/${product.id}/editar`} className="rounded bg-signal px-3 py-2 text-sm font-medium text-panel hover:bg-signal-deep">Editar producto</Link>
            <button type="button" onClick={addToComparison} disabled={currentIds.length >= 4 && !currentIds.includes(product.id)} className="rounded border border-rule px-3 py-2 text-sm font-medium hover:bg-tray disabled:opacity-50">Añadir a comparación</button>
            {currentIds.length > 0 ? <Link to={`/productos/comparar?ids=${encodeURIComponent(currentIds.join(','))}`} className="rounded border border-rule px-3 py-2 text-sm hover:bg-tray">Abrir comparación ({currentIds.length})</Link> : null}
            <button type="button" onClick={() => duplicateMutation.mutate(product.id)} disabled={duplicateMutation.isPending} className="rounded border border-rule px-3 py-2 text-sm hover:bg-tray">{duplicateMutation.isPending ? 'Duplicando…' : 'Duplicar'}</button>
            <button type="button" onClick={() => { if (window.confirm(`¿Archivar “${product.nombre}”?`)) archiveMutation.mutate(product.id) }} disabled={archiveMutation.isPending} className="rounded border border-rule px-3 py-2 text-sm text-signal-deep hover:bg-tray">Archivar</button>
          </div>
          {duplicateMutation.isError || archiveMutation.isError ? <p role="alert" className="text-sm text-signal-deep">No se pudo completar la acción. Vuelve a intentarlo.</p> : null}
        </section>
      </div>
    </div>
  )
}
