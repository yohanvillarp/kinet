import { Link, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { kinetApi, type FootwearCategory, type Product } from '@/shared/api'
import { CATEGORY_LABELS, formatSoles } from '@/shared/lib'
import { EChart, FootwearGlyph } from '@/shared/ui'

const ATTRIBUTES = [
  ['comodidad', 'Comodidad'], ['durabilidad', 'Durabilidad'], ['estetica', 'Estética'], ['resistencia', 'Resistencia'], ['sostenibilidad', 'Sostenibilidad'],
] as const

export function ProductComparisonPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const ids = (searchParams.get('ids') ?? '').split(',').filter(Boolean).slice(0, 4)
  const productsQuery = useQuery({ queryKey: ['products'], queryFn: kinetApi.listProducts })
  const allProducts = productsQuery.data ?? []
  const products = ids.map((id) => allProducts.find((product) => product.id === id)).filter((product): product is Product => Boolean(product))
  const invalidIds = ids.filter((id) => !allProducts.some((product) => product.id === id))
  const option = ({
    tooltip: { trigger: 'item' },
    legend: { bottom: 0, type: 'scroll', textStyle: { fontSize: 11 } },
    radar: { radius: '62%', indicator: ATTRIBUTES.map(([, name]) => ({ name, max: 1 })) },
    series: [{ type: 'radar', data: products.map((product) => ({ name: product.nombre, value: ATTRIBUTES.map(([key]) => product[key]), areaStyle: { opacity: 0.08 } })) }],
  })

  const updateIds = (next: string[]) => setSearchParams((current) => { if (next.length) current.set('ids', next.join(',')); else current.delete('ids'); return current })
  const addProduct = (id: string) => { if (id && !ids.includes(id) && ids.length < 4) updateIds([...ids, id]) }

  if (productsQuery.isPending) return <p role="status" className="py-12 text-sm text-ink-muted">Cargando comparación…</p>
  if (productsQuery.isError) return <section><h1 className="text-lg font-semibold">No se pudo cargar el catálogo</h1><Link to="/productos" className="mt-3 inline-block underline">Volver al catálogo</Link></section>

  return <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
      <div><Link to={`/productos?${new URLSearchParams([...searchParams.entries()].filter(([key]) => key !== 'ids').concat([['comparar', ids.join(',')]]))}`} className="text-sm text-data-cobalt underline underline-offset-2">← Volver al catálogo</Link><h1 className="mt-2 font-display text-2xl font-semibold">Comparación de productos</h1><p className="mt-1 text-sm text-ink-muted">Atributos del catálogo experimental para {products.length} {products.length === 1 ? 'producto' : 'productos'}.</p></div>
      <div className="flex items-center gap-2"><label htmlFor="add-product" className="sr-only">Añadir producto</label><select id="add-product" value="" onChange={(event) => addProduct(event.target.value)} disabled={ids.length >= 4} className="max-w-56 rounded border border-rule bg-panel px-2 py-2 text-sm"><option value="">Añadir producto…</option>{allProducts.filter((product) => !ids.includes(product.id)).map((product) => <option key={product.id} value={product.id}>{product.nombre}</option>)}</select><button type="button" onClick={() => updateIds([])} className="rounded border border-rule px-3 py-2 text-sm hover:bg-tray">Limpiar</button></div>
    </div>
    {invalidIds.length ? <p role="status" className="text-sm text-data-ochre">Se retiraron identificadores que ya no están disponibles en el catálogo.</p> : null}
    {products.length < 2 ? <section className="border-y border-rule py-8"><h2 className="font-semibold">Selecciona al menos dos productos</h2><p className="mt-1 text-sm text-ink-muted">Añade productos aquí o vuelve al catálogo para escogerlos.</p><Link to="/productos" className="mt-3 inline-block rounded bg-stage px-3 py-2 text-sm text-panel">Abrir catálogo</Link></section> : <>
      <section className="grid gap-4" style={{ gridTemplateColumns: `repeat(${products.length}, minmax(180px, 1fr))` }}>
        {products.map((product) => <article key={product.id} className="min-w-0 border-b border-rule pb-3 text-center"><FootwearGlyph category={product.categoria as FootwearCategory} className="mx-auto h-28 w-full max-w-56 text-stage"/><h2 className="mt-2 truncate text-sm font-semibold">{product.nombre}</h2><p className="text-xs text-ink-muted">{CATEGORY_LABELS[product.categoria]}</p><p className="mt-1 font-data text-base font-semibold">{formatSoles(product.precio)}</p><button type="button" onClick={() => updateIds(ids.filter((id) => id !== product.id))} aria-label={`Retirar ${product.nombre}`} className="mt-2 text-xs text-data-cobalt underline underline-offset-2">Retirar</button></article>)}
      </section>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(300px,0.8fr)]">
        <section className="overflow-x-auto"><h2 className="mb-2 text-base font-semibold">Diferencias por atributo</h2><table className="w-full min-w-[640px] border-collapse text-left text-sm"><thead><tr><th className="border-b border-rule px-3 py-2">Atributo</th>{products.map((product) => <th key={product.id} className="border-b border-rule px-3 py-2">{product.nombre}</th>)}</tr></thead><tbody>
          {([['Precio', (p: typeof products[number]) => formatSoles(p.precio)], ['Costo unitario', (p: typeof products[number]) => formatSoles(p.costo_unitario)], ['Margen bruto', (p: typeof products[number]) => formatSoles(p.precio - p.costo_unitario)], ['Categoría', (p: typeof products[number]) => CATEGORY_LABELS[p.categoria]], ['Material', (p: typeof products[number]) => p.material], ['Color', (p: typeof products[number]) => p.color], ['Tallas', (p: typeof products[number]) => p.tallas_disponibles.join(', ')], ...ATTRIBUTES.map(([key, label]) => [label, (p: typeof products[number]) => `${Math.round(p[key] * 100)} / 100`] as const)] as const).map(([label, value]) => <tr key={label} className="border-b border-rule/70"><th scope="row" className="bg-surface px-3 py-2 font-medium">{label}</th>{products.map((product) => <td key={product.id} className="px-3 py-2">{value(product)}</td>)}</tr>)}
        </tbody></table></section>
        <section className="border-t border-rule pt-3"><h2 className="text-base font-semibold">Perfil de atributos</h2><p className="text-xs text-ink-muted">Escala del catálogo: 0 a 1. La tabla conserva los valores exactos.</p><EChart option={option} height={320} ariaLabel="Gráfico radar de atributos comparados"/></section>
      </div>
    </>}
  </div>
}
