import { useEffect, useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { LayoutGrid, Plus, Scale, Table2 } from 'lucide-react'
import {
  kinetApi,
  type FootwearCategory,
  type ProductInput,
} from '@/shared/api'
import { CATEGORY_LABELS, CHANNEL_LABELS, formatSoles } from '@/shared/lib'
import { FootwearGlyph, LabLoader, ProvenanceTag } from '@/shared/ui'
import { useWorkspaceStore } from '@/entities/workspace'

const productSchema = z
  .object({
    nombre: z.string().min(2, 'Ingresa al menos 2 caracteres'),
    categoria: z.enum([
      'deportivo',
      'running',
      'casual',
      'urbano',
      'formal',
      'outdoor',
      'botas',
      'sandalias',
      'trabajo',
      'especializado',
    ]),
    marca: z.string().min(2, 'Ingresa una marca ficticia'),
    precio: z.number().positive().max(5000),
    costo_unitario: z.number().positive().max(4000),
    material: z.string().min(2),
    color: z.string().min(2),
    comodidad: z.number().min(0).max(1),
    durabilidad: z.number().min(0).max(1),
    estetica: z.number().min(0).max(1),
    resistencia: z.number().min(0).max(1),
    sostenibilidad: z.number().min(0).max(1),
    temporada: z.enum(['todo_el_ano', 'verano', 'invierno', 'media_estacion']),
    canal: z.enum(['tienda_fisica', 'comercio_electronico', 'marketplace', 'omnicanal']),
  })
  .refine((d) => d.costo_unitario < d.precio, {
    message: 'El costo unitario debe ser menor al precio de venta',
    path: ['costo_unitario'],
  })

type ProductFormValues = z.infer<typeof productSchema>

const EMPTY_FORM: ProductFormValues = {
  nombre: '',
  categoria: 'running',
  marca: 'Kuntur Lab',
  precio: 320,
  costo_unitario: 140,
  material: 'Malla técnica reciclada',
  color: 'Terracota / Arena',
  comodidad: 0.85,
  durabilidad: 0.78,
  estetica: 0.82,
  resistencia: 0.75,
  sostenibilidad: 0.7,
  temporada: 'todo_el_ano',
  canal: 'omnicanal',
}

export function ProductsPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const location = useLocation()
  const { id: routeProductId } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const { preferences, updatePreferences } = useWorkspaceStore()
  const isFormRoute = location.pathname === '/productos/nuevo' || location.pathname.endsWith('/editar')
  const editingId = location.pathname.endsWith('/editar') ? routeProductId ?? null : null
  const categoryFilter = searchParams.get('categoria') ?? preferences.productsCategory
  const vistaParam = searchParams.get('vista')
  const viewMode: 'galeria' | 'tabla' =
    vistaParam === 'tabla' ? 'tabla' : vistaParam === 'galeria' ? 'galeria' : preferences.productsViewMode
  const compareIds = (searchParams.get('comparar') ?? '').split(',').filter(Boolean).slice(0, 4)

  const productsQuery = useQuery({ queryKey: ['products'], queryFn: kinetApi.listProducts })

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: EMPTY_FORM,
  })
  const { reset } = form

  const saveMutation = useMutation({
    mutationFn: async (values: ProductFormValues) => {
      const payload: ProductInput = {
        ...values,
        tallas_disponibles: [36, 37, 38, 39, 40, 41, 42, 43, 44],
      }
      if (editingId) return kinetApi.updateProduct(editingId, payload)
      return kinetApi.createProduct(payload)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] })
      form.reset(EMPTY_FORM)
      navigate('/productos', { replace: true })
    },
  })

  const products = useMemo(() => productsQuery.data ?? [], [productsQuery.data])
  const filteredProducts = useMemo(
    () => (categoryFilter === 'todas' ? products : products.filter((p) => p.categoria === categoryFilter)),
    [products, categoryFilter],
  )

  useEffect(() => {
    if (!isFormRoute) return
    const product = editingId ? products.find((item) => item.id === editingId) : null
    if (!editingId) reset(EMPTY_FORM)
    else if (product) reset({
      nombre: product.nombre,
      categoria: product.categoria,
      marca: product.marca,
      precio: product.precio,
      costo_unitario: product.costo_unitario,
      material: product.material,
      color: product.color,
      comodidad: product.comodidad,
      durabilidad: product.durabilidad,
      estetica: product.estetica,
      resistencia: product.resistencia,
      sostenibilidad: product.sostenibilidad,
      temporada: product.temporada,
      canal: product.canal,
    })
  }, [editingId, isFormRoute, products, reset])

  const updateSearch = (key: string, value: string | null) => {
    if (key === 'categoria') updatePreferences({ productsCategory: value ?? 'todas' })
    if (key === 'vista') updatePreferences({ productsViewMode: value === 'tabla' ? 'tabla' : 'galeria' })
    setSearchParams((params) => {
      if (value) params.set(key, value)
      else params.delete(key)
      return params
    }, { replace: true })
  }

  const toggleCompare = (id: string) => {
    const next = compareIds.includes(id)
      ? compareIds.filter((item) => item !== id)
      : compareIds.length < 4 ? [...compareIds, id] : compareIds
    updateSearch('comparar', next.length ? next.join(',') : null)
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Compact studio toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-rule bg-surface px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-base font-semibold text-ink">{isFormRoute ? editingId ? 'Editar producto' : 'Crear producto' : 'Catálogo experimental de calzado'}</h1>
          <ProvenanceTag kind="sintetico" detail={`${products.length} modelos`} />
        </div>

        <div className="flex items-center gap-2">
          {!isFormRoute ? <div className="flex items-center gap-0.5 rounded bg-tray p-0.5 text-xs">
            <button
              type="button"
              onClick={() => updateSearch('vista', null)}
              className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium ${
                viewMode === 'galeria' ? 'bg-panel text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Galería
            </button>
            <button
              type="button"
              onClick={() => updateSearch('vista', 'tabla')}
              className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium ${
                viewMode === 'tabla' ? 'bg-panel text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              Tabla
            </button>
          </div> : null}

      {isFormRoute ? <Link to="/productos" className="rounded border border-rule px-3 py-1.5 text-xs font-medium hover:bg-tray">Volver al catálogo</Link> : <Link to="/productos/nuevo" className="inline-flex items-center gap-1.5 rounded bg-signal px-3 py-1.5 text-xs font-medium text-panel hover:bg-signal-deep"><Plus aria-hidden="true" className="h-3.5 w-3.5" />Nuevo producto</Link>}
        </div>
      </div>

      {!isFormRoute ? <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => updateSearch('categoria', null)}
          className={`rounded border px-2.5 py-1 text-xs font-medium ${
            categoryFilter === 'todas'
              ? 'border-stage bg-stage text-panel'
              : 'border-rule bg-panel text-ink hover:bg-tray'
          }`}
        >
          Todas ({products.length})
        </button>
        {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => updateSearch('categoria', key)}
            className={`rounded border px-2.5 py-1 text-xs ${
              categoryFilter === key
                ? 'border-stage bg-stage text-panel'
                : 'border-rule bg-panel text-ink hover:bg-tray'
            }`}
          >
            {label}
          </button>
        ))}
      </div> : null}

      {/* Contextual Product Editor */}
      {editingId && !productsQuery.isPending && !products.some((product) => product.id === editingId) ? <p role="alert" className="text-sm text-signal-deep">No se encontró el producto que quieres editar. Vuelve al catálogo y selecciona otro.</p> : null}
      {isFormRoute && !(editingId && !productsQuery.isPending && !products.some((product) => product.id === editingId)) ? (
        <form
          onSubmit={form.handleSubmit((vals) => saveMutation.mutate(vals))}
          className="grid grid-cols-1 gap-3.5 rounded-lg border border-rule bg-panel p-4 md:grid-cols-4"
        >
          <div className="md:col-span-4 flex items-center justify-between border-b border-rule pb-2">
            <h2 className="text-sm font-semibold text-ink">
              {editingId ? 'Editar modelo de calzado' : 'Crear modelo experimental'}
            </h2>
            <span className="text-xs text-ink-muted">Los experimentos previos preservan sus precios históricos.</span>
          </div>

          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-ink">Nombre</span>
            <input {...form.register('nombre')} className="rounded border border-rule px-2.5 py-1.5 text-xs" />
            {form.formState.errors.nombre ? (
              <span className="text-signal-deep">{form.formState.errors.nombre.message}</span>
            ) : null}
          </label>

          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-ink">Categoría</span>
            <select {...form.register('categoria')} className="rounded border border-rule bg-panel px-2.5 py-1.5 text-xs">
              {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-ink">Marca ficticia</span>
            <input {...form.register('marca')} className="rounded border border-rule px-2.5 py-1.5 text-xs" />
          </label>

          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-ink">Canal comercial</span>
            <select {...form.register('canal')} className="rounded border border-rule bg-panel px-2.5 py-1.5 text-xs">
              {Object.entries(CHANNEL_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-ink">Precio (S/)</span>
            <input
              type="number"
              step="1"
              {...form.register('precio', { valueAsNumber: true })}
              className="font-data rounded border border-rule px-2.5 py-1.5 text-xs"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-ink">Costo unitario (S/)</span>
            <input
              type="number"
              step="1"
              {...form.register('costo_unitario', { valueAsNumber: true })}
              className="font-data rounded border border-rule px-2.5 py-1.5 text-xs"
            />
            {form.formState.errors.costo_unitario ? (
              <span className="text-signal-deep">{form.formState.errors.costo_unitario.message}</span>
            ) : null}
          </label>

          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-ink">Material</span>
            <input {...form.register('material')} className="rounded border border-rule px-2.5 py-1.5 text-xs" />
          </label>

          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-ink">Color</span>
            <input {...form.register('color')} className="rounded border border-rule px-2.5 py-1.5 text-xs" />
          </label>

          {(
            [
              ['comodidad', 'Comodidad'],
              ['durabilidad', 'Durabilidad'],
              ['estetica', 'Estética'],
              ['resistencia', 'Resistencia'],
              ['sostenibilidad', 'Sostenibilidad'],
            ] as const
          ).map(([field, label]) => (
            <label key={field} className="flex flex-col gap-1 text-xs">
              <div className="flex justify-between">
                <span className="font-medium text-ink">{label}</span>
                <span className="font-data text-ink-muted">{Math.round((form.watch(field) ?? 0) * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.02}
                {...form.register(field, { valueAsNumber: true })}
                className="accent-signal"
              />
            </label>
          ))}

          <div className="md:col-span-4 flex items-center justify-end gap-2 border-t border-rule pt-3">
            <button
              type="button"
              onClick={() => navigate('/productos')}
              className="rounded border border-rule px-3 py-1.5 text-xs font-medium text-ink hover:bg-tray"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="rounded bg-signal px-4 py-1.5 text-xs font-medium text-panel hover:bg-signal-deep disabled:opacity-60"
            >
              {saveMutation.isPending ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Crear producto'}
            </button>
          </div>
        </form>
      ) : null}

      {!isFormRoute ? <><div className="grid grid-cols-1 gap-4">
        {/* Left: Visual Footwear Gallery (default) or Table View */}
        <section>
          {productsQuery.isPending ? (
            <LabLoader label="Cargando catálogo experimental…" detail="Obteniendo modelos de calzado y atributos" />
          ) : viewMode === 'galeria' ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredProducts.map((p) => {
                const marginPct = Math.round(((p.precio - p.costo_unitario) / p.precio) * 100)
                const isCompared = compareIds.includes(p.id)
                return (
                  <article
                    key={p.id}
                    className={`flex flex-col justify-between rounded-lg border bg-panel transition-colors ${
                      isCompared ? 'border-data-cobalt' : 'border-rule'
                    }`}
                  >
                    {/* Visual Specimen Header */}
                    <div className="flex items-center justify-between border-b border-rule/70 bg-surface px-4 py-3">
                      <Link to={`/productos/${p.id}`} aria-label={`Ver ${p.nombre}`} className="rounded-sm focus-visible:outline-2 focus-visible:outline-signal"><FootwearGlyph category={p.categoria as FootwearCategory} className="h-20 w-32 text-stage" /></Link>
                      <div className="text-right">
                        <div className="font-data whitespace-nowrap text-base font-semibold text-ink">
                          {formatSoles(p.precio)}
                        </div>
                        <div className="font-data whitespace-nowrap text-xs text-data-teal">
                          Margen {marginPct}%
                        </div>
                      </div>
                    </div>

                    {/* Product Specs */}
                    <div className="flex flex-1 flex-col gap-2.5 p-3.5 text-xs">
                      <div>
                        <Link to={`/productos/${p.id}`} className="font-display text-sm font-semibold text-ink hover:underline">{p.nombre}</Link>
                        <div className="text-ink-muted">
                          {CATEGORY_LABELS[p.categoria]} · {p.marca}
                        </div>
                      </div>

                      <div className="text-ink-muted">
                        {p.material} · {p.color}
                      </div>

                      <div className="grid grid-cols-3 gap-2 border-t border-rule/60 pt-2">
                        {[
                          { label: 'Comod.', val: p.comodidad, color: 'bg-data-teal' },
                          { label: 'Durab.', val: p.durabilidad, color: 'bg-data-cobalt' },
                          { label: 'Estét.', val: p.estetica, color: 'bg-signal' },
                        ].map((attr) => (
                          <div key={attr.label}>
                            <div className="flex justify-between text-xs">
                              <span className="text-ink-muted">{attr.label}</span>
                              <span className="font-data text-ink">{Math.round(attr.val * 100)}</span>
                            </div>
                            <div className="mt-1 h-1.5 w-full rounded bg-tray">
                              <div className={`h-1.5 rounded ${attr.color}`} style={{ width: `${Math.round(attr.val * 100)}%` }} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Contextual Actions */}
                    <div className="flex items-center justify-between border-t border-rule/70 px-3 py-2 text-xs">
                      <button
                        type="button"
                        onClick={() => toggleCompare(p.id)}
                        className={`inline-flex items-center gap-1 rounded border px-2 py-1 font-medium ${
                          isCompared
                            ? 'border-data-cobalt bg-data-cobalt text-panel'
                            : 'border-rule bg-surface text-ink hover:bg-tray'
                        }`}
                      >
                        <Scale className="h-3 w-3" />
                        {isCompared ? 'Comparando' : 'Comparar'}
                      </button>

                      <Link to={`/productos/${p.id}`} className="text-xs font-medium text-data-cobalt underline underline-offset-2">Ver detalle</Link>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-rule bg-panel">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-tray text-ink">
                  <tr>
                    <th className="border-b border-rule px-3 py-2 font-medium">Producto</th>
                    <th className="border-b border-rule px-3 py-2 font-medium">Categoría</th>
                    <th className="border-b border-rule px-3 py-2 font-medium text-right">Precio</th>
                    <th className="border-b border-rule px-3 py-2 font-medium text-right">Costo</th>
                    <th className="border-b border-rule px-3 py-2 font-medium text-right">Margen</th>
                    <th className="border-b border-rule px-3 py-2 font-medium text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((p) => {
                    const marginPct = Math.round(((p.precio - p.costo_unitario) / p.precio) * 100)
                    return (
                      <tr key={p.id} className="border-b border-rule/70 hover:bg-tray/40">
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-2.5">
                            <FootwearGlyph category={p.categoria as FootwearCategory} className="h-7 w-12 text-stage" />
                            <div>
                              <div className="font-medium text-ink">{p.nombre}</div>
                              <div className="text-ink-muted">{p.marca}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2">{CATEGORY_LABELS[p.categoria]}</td>
                        <td className="font-data whitespace-nowrap px-3 py-2 text-right font-medium">
                          {formatSoles(p.precio)}
                        </td>
                        <td className="font-data whitespace-nowrap px-3 py-2 text-right text-ink-muted">
                          {formatSoles(p.costo_unitario)}
                        </td>
                        <td className="font-data whitespace-nowrap px-3 py-2 text-right font-medium text-data-teal">
                          {marginPct}%
                        </td>
                        <td className="px-3 py-2 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => toggleCompare(p.id)}
                              className="rounded border border-rule px-2 py-1 text-xs hover:bg-tray"
                            >
                              Comparar
                            </button>
                            <Link to={`/productos/${p.id}`} className="rounded border border-rule px-2 py-1 hover:bg-tray">Detalle</Link>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

      </div>
      {compareIds.length ? <aside aria-label="Productos seleccionados para comparar" className="sticky bottom-2 z-20 flex flex-wrap items-center justify-between gap-3 border border-rule bg-panel p-3 shadow-lg">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold">{compareIds.length} de 4 productos seleccionados</p>
          <div className="mt-1 flex flex-wrap gap-2">
            {products.filter((product) => compareIds.includes(product.id)).map((product) => <button key={product.id} type="button" onClick={() => toggleCompare(product.id)} className="max-w-48 truncate border-b border-rule text-xs text-ink-muted hover:text-signal" aria-label={`Retirar ${product.nombre} de la comparación`}>{product.nombre} ×</button>)}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => updateSearch('comparar', null)} className="rounded border border-rule px-3 py-2 text-xs font-medium hover:bg-tray">Limpiar</button>
          <Link aria-disabled={compareIds.length < 2} to={compareIds.length > 1 ? `/productos/comparar?ids=${encodeURIComponent(compareIds.join(','))}&categoria=${encodeURIComponent(categoryFilter)}&vista=${viewMode}` : '#'} onClick={(event) => { if (compareIds.length < 2) event.preventDefault() }} className={`rounded px-3 py-2 text-xs font-medium ${compareIds.length > 1 ? 'bg-signal text-panel hover:bg-signal-deep' : 'cursor-not-allowed bg-tray text-ink-muted'}`}>Comparar productos</Link>
        </div>
      </aside> : null}
      </> : null}
    </div>
  )
}
