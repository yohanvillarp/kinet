import { Suspense, lazy, useEffect } from 'react'
import { BrowserRouter, Link, NavLink, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router'
import { useIsFetching, useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { Activity, BrainCircuit, Database, FlaskConical, Footprints, Lock, Users } from 'lucide-react'
import { kinetApi } from '@/shared/api'
import { LabLoader, ToastViewport } from '@/shared/ui'
import { getModuleAccess, useWorkspaceStore, type LabModuleKey } from '@/entities/workspace'
import { AppProviders } from './providers/AppProviders'

const loadHomePage = () => import('@/pages/home')
const loadPopulationPage = () => import('@/pages/population')
const loadProductsPage = () => import('@/pages/products')
const loadMarketPage = () => import('@/pages/market')
const loadExperimentsPage = () => import('@/pages/experiments')
const loadDataPage = () => import('@/pages/data')
const loadModelsPage = () => import('@/pages/models')

const HomePage = lazy(() => loadHomePage().then((m) => ({ default: m.HomePage })))
const PopulationPage = lazy(() => loadPopulationPage().then((m) => ({ default: m.PopulationPage })))
const ProductsPage = lazy(() => loadProductsPage().then((m) => ({ default: m.ProductsPage })))
const ProductDetailPage = lazy(() => loadProductsPage().then((m) => ({ default: m.ProductDetailPage })))
const ProductComparisonPage = lazy(() => loadProductsPage().then((m) => ({ default: m.ProductComparisonPage })))
const MarketPage = lazy(() => loadMarketPage().then((m) => ({ default: m.MarketPage })))
const ExperimentsPage = lazy(() => loadExperimentsPage().then((m) => ({ default: m.ExperimentsPage })))
const DataPage = lazy(() => loadDataPage().then((m) => ({ default: m.DataPage })))
const ModelsLayout = lazy(() => loadModelsPage().then((m) => ({ default: m.ModelsLayout })))
const ModelsTrainingPage = lazy(() => loadModelsPage().then((m) => ({ default: m.ModelsTrainingPage })))
const ModelsEvaluationPage = lazy(() => loadModelsPage().then((m) => ({ default: m.ModelsEvaluationPage })))
const ModelsPredictionPage = lazy(() => loadModelsPage().then((m) => ({ default: m.ModelsPredictionPage })))
const ModelsFlowPage = lazy(() => loadModelsPage().then((m) => ({ default: m.ModelsFlowPage })))
const NotFoundPage = lazy(() => import('@/pages/not-found').then((m) => ({ default: m.NotFoundPage })))

const MODULE_CHUNK_LOADERS: Record<LabModuleKey, () => Promise<unknown>> = {
  poblaciones: loadPopulationPage,
  productos: loadProductsPage,
  mercado: loadMarketPage,
  experimentos: loadExperimentsPage,
  datos: loadDataPage,
  modelos: loadModelsPage,
}

const NAV_ITEMS: Array<{ key: LabModuleKey; to: string; label: string; icon: typeof Users }> = [
  { key: 'poblaciones', to: '/poblaciones', label: 'Poblaciones', icon: Users },
  { key: 'productos', to: '/productos', label: 'Productos', icon: Footprints },
  { key: 'mercado', to: '/mercado', label: 'Mercado', icon: Activity },
  { key: 'experimentos', to: '/experimentos', label: 'Experimentos', icon: FlaskConical },
  { key: 'datos', to: '/datos', label: 'Datos', icon: Database },
  { key: 'modelos', to: '/modelos', label: 'Modelos', icon: BrainCircuit },
]

function KinetBrandMark() {
  return (
    <svg viewBox="0 0 32 32" fill="none" className="h-7 w-7 shrink-0" aria-hidden="true">
      <rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="#16191d" stroke="#2c333d" strokeWidth="1.2" />
      {/* Kinetic trajectory arc + footwear sole vector */}
      <path
        d="M7.5 21.5C11.5 22.8 18.5 22.6 24.5 19.2"
        stroke="#b93e18"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M9.5 17.5L13.5 10.5L17.5 15.5L22.5 11.5"
        stroke="#f6f8fa"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="22.5" cy="11.5" r="2.1" fill="#34d399" />
    </svg>
  )
}

function WorkspaceLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const isFetching = useIsFetching()
  const { activePopulationId } = useWorkspaceStore()
  const healthQuery = useQuery({
    queryKey: ['api-health'],
    queryFn: kinetApi.checkHealth,
    retry: import.meta.env.DEV ? 0 : 1,
    retryDelay: 2500,
  })
  const populationsQuery = useQuery({ queryKey: ['populations'], queryFn: kinetApi.listPopulations })
  const scenariosQuery = useQuery({ queryKey: ['scenarios'], queryFn: () => kinetApi.listScenarios() })
  const activePopulationSummary =
    (populationsQuery.data ?? []).find((p) => p.id === activePopulationId) ??
    populationsQuery.data?.[0] ??
    null
  const hasPopulations = (populationsQuery.data?.length ?? 0) > 0
  const hasScenarios = (scenariosQuery.data?.length ?? 0) > 0
  const readiness = { hasPopulations, hasScenarios }

  // Dynamic document title per route (without em-dash)
  useEffect(() => {
    const path = location.pathname
    let title = 'Kinet: Laboratorio de simulación de mercado de calzado'
    if (path.startsWith('/poblaciones')) title = 'Poblaciones | Kinet'
    else if (path.startsWith('/productos')) title = 'Catálogo de productos | Kinet'
    else if (path.startsWith('/mercado')) title = 'Simulador de mercado | Kinet'
    else if (path.startsWith('/experimentos')) title = 'Experimentos A/B | Kinet'
    else if (path.startsWith('/datos')) title = 'Explorador de datos | Kinet'
    else if (path.startsWith('/modelos/evaluacion')) title = 'Evaluación de modelos | Kinet'
    else if (path.startsWith('/modelos/prediccion')) title = 'Predicción individual | Kinet'
    else if (path.startsWith('/modelos')) title = 'Entrenamiento de modelos | Kinet'
    else if (path.startsWith('/ml/flujo')) title = 'Flujo técnico ML | Kinet'
    document.title = title
  }, [location.pathname])

  // Global keyboard shortcuts: Alt+0 (Inicio), Alt+1..6 (módulos desbloqueados)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return
      }
      if (e.key === '0') {
        e.preventDefault()
        navigate('/')
        return
      }
      const num = Number(e.key)
      if (num >= 1 && num <= NAV_ITEMS.length) {
        const item = NAV_ITEMS[num - 1]
        if (getModuleAccess(item.key, { hasPopulations, hasScenarios }).unlocked) {
          e.preventDefault()
          navigate(item.to)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [navigate, hasPopulations, hasScenarios])

  const prefetchModule = (key: LabModuleKey) => {
    void MODULE_CHUNK_LOADERS[key]()
    const popId = activePopulationId ?? populationsQuery.data?.[0]?.id ?? null
    if (key === 'productos' || key === 'mercado' || key === 'experimentos') {
      void queryClient.prefetchQuery({ queryKey: ['products'], queryFn: kinetApi.listProducts })
    }
    if ((key === 'poblaciones' || key === 'mercado' || key === 'modelos') && popId) {
      void queryClient.prefetchQuery({
        queryKey: ['population', popId],
        queryFn: () => kinetApi.getPopulation(popId),
      })
    }
    if (key === 'modelos') {
      void queryClient.prefetchQuery({ queryKey: ['ml-models'], queryFn: kinetApi.listMLModels })
    }
  }

  const isViewportLocked =
    location.pathname.startsWith('/poblaciones') ||
    location.pathname.startsWith('/experimentos') ||
    location.pathname.startsWith('/modelos') ||
    location.pathname.startsWith('/datos')

  return (
    <div
      className={`flex flex-col bg-paper text-ink ${
        isViewportLocked ? 'min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden' : 'min-h-screen'
      }`}
    >
      {/* Zero-layout-shift skip link using transform */}
      <a
        href="#contenido"
        className="fixed top-2 left-3 z-50 -translate-y-16 rounded border border-rule bg-panel px-3 py-1.5 text-xs font-medium text-ink shadow-sm transition-transform focus:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
      >
        Saltar al contenido
      </a>

      {/* Custom Laboratory Studio Navbar */}
      <header className="sticky top-0 z-30 border-b border-rule bg-panel/95 backdrop-blur-xs">
        {/* Subtle top activity indicator during background fetches */}
        {isFetching > 0 ? (
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-0.5 overflow-hidden bg-signal/15">
            <motion.div
              className="h-full w-1/3 bg-signal"
              animate={{ x: ['-100%', '400%'] }}
              transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
            />
          </div>
        ) : null}
        <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-2 px-3 py-2 lg:flex-nowrap lg:px-5">
          {/* Left: Kinet kinetic emblem + title */}
          <Link
            to="/"
            aria-label="Kinet, inicio"
            className="group flex shrink-0 items-center gap-2.5 rounded-md pr-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
          >
            <motion.div
              whileHover={{ rotate: -4, scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 450, damping: 24 }}
            >
              <KinetBrandMark />
            </motion.div>
            <div className="flex flex-col leading-none">
              <span className="font-display text-base font-bold tracking-tight text-ink">Kinet</span>
              <span className="mt-0.5 text-xs text-ink-muted">Lab de calzado</span>
            </div>
          </Link>

          {/* Center: Optical instrument navigation tray with Motion layoutId spring indicator */}
          <nav
            aria-label="Módulos del laboratorio"
            className="flex items-center gap-0.5 overflow-x-auto rounded-lg border border-rule/80 bg-surface p-1"
          >
            {NAV_ITEMS.map(({ key, to, label, icon: Icon }) => {
              const access = getModuleAccess(key, readiness)
              const isLocked = !access.unlocked
              const isCurrent = !isLocked && (location.pathname === to || location.pathname.startsWith(`${to}/`))

              if (isLocked) {
                return (
                  <button
                    key={to}
                    type="button"
                    disabled
                    aria-disabled="true"
                    title={access.reason ?? undefined}
                    className="relative shrink-0 cursor-not-allowed rounded-md opacity-45"
                  >
                    <span className="relative z-10 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-ink-muted">
                      <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                      <span>{label}</span>
                      <Lock aria-hidden="true" className="h-3 w-3 shrink-0 text-ink-muted" />
                    </span>
                  </button>
                )
              }

              return (
                <NavLink
                  key={to}
                  to={to}
                  onMouseEnter={() => prefetchModule(key)}
                  onFocus={() => prefetchModule(key)}
                  className="relative shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-signal"
                >
                  {isCurrent ? (
                    <motion.span
                      layoutId="kinet-nav-active-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }}
                      className="absolute inset-0 rounded-md bg-stage shadow-xs"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute right-3 bottom-0.5 left-3 h-0.5 rounded-full bg-signal"
                      />
                    </motion.span>
                  ) : null}

                  <motion.span
                    whileTap={{ scale: 0.97 }}
                    className={`relative z-10 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${
                      isCurrent ? 'text-panel' : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    <Icon
                      aria-hidden="true"
                      className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                        isCurrent ? 'text-panel' : 'text-ink-muted'
                      }`}
                    />
                    <span>{label}</span>
                  </motion.span>
                </NavLink>
              )
            })}
          </nav>

          {/* Right: Active population badge + Live engine telemetry indicator */}
          <div className="flex shrink-0 items-center gap-2">
            {activePopulationSummary ? (
              <Link
                to="/poblaciones"
                title={`Población activa: ${activePopulationSummary.nombre} (semilla #${activePopulationSummary.semilla})`}
                className="font-data hidden items-center gap-1.5 rounded-md border border-rule bg-surface px-2.5 py-1.5 text-xs text-ink transition-colors hover:bg-tray md:inline-flex"
              >
                <Users className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                <span>n={activePopulationSummary.tamano}</span>
              </Link>
            ) : null}

            <div
              className="flex shrink-0 items-center gap-2 rounded-md border border-rule bg-surface px-2.5 py-1.5 text-xs"
              aria-label={healthQuery.isSuccess ? 'Motor Python conectado' : 'Motor Python sin conexión'}
            >
              <span className="relative flex h-2 w-2" aria-hidden="true">
                {healthQuery.isSuccess ? (
                  <motion.span
                    animate={{ scale: [1, 1.85, 1], opacity: [0.65, 0, 0.65] }}
                    transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                    className="absolute inline-flex h-full w-full rounded-full bg-data-teal"
                  />
                ) : null}
                <span
                  className={`relative inline-flex h-2 w-2 rounded-full ${
                    healthQuery.isSuccess ? 'bg-data-teal' : 'bg-data-ochre'
                  }`}
                />
              </span>
              <span className="font-data hidden text-ink sm:inline">
                {healthQuery.isSuccess ? 'Motor activo' : 'Sin conexión'}
              </span>
            </div>
          </div>
        </div>
      </header>

      {healthQuery.isError ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-data-ochre/40 bg-data-ochre/10 px-4 py-2 text-xs text-ink"
        >
          {import.meta.env.DEV ? (
            <span>
              No se detectó el backend local en <code className="font-data">http://127.0.0.1:8000</code>. Inícialo desde{' '}
              <code className="font-data">apps/api</code> para cargar datos.
            </span>
          ) : (
            <span>
              No se pudo conectar con el servidor de simulación en este momento. Si el servicio está iniciando, intenta de nuevo en unos segundos.
            </span>
          )}
          <button
            type="button"
            onClick={() => healthQuery.refetch()}
            className="rounded border border-rule bg-panel px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:bg-tray"
          >
            Reintentar
          </button>
        </div>
      ) : null}

      <main
        id="contenido"
        className={
          isViewportLocked
            ? 'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden'
            : 'mx-auto flex w-full max-w-[1680px] flex-1 flex-col p-3 lg:p-4'
        }
      >
        <Suspense fallback={<LabLoader label="Cargando módulo…" />}>
          <motion.div
            key={location.pathname.split('/')[1] || 'inicio'}
            initial={{ opacity: 0.92 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
            className={isViewportLocked ? 'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden' : 'flex flex-1 flex-col'}
          >
            <Outlet />
          </motion.div>
        </Suspense>
      </main>
      <ToastViewport />
    </div>
  )
}

function AppRoutes() {
  return (
    <Routes>
      <Route element={<WorkspaceLayout />}>
        <Route index element={<HomePage />} />
        <Route path="poblaciones" element={<PopulationPage />} />
        <Route path="productos" element={<ProductsPage />} />
        <Route path="productos/nuevo" element={<ProductsPage />} />
        <Route path="productos/:id" element={<ProductDetailPage />} />
        <Route path="productos/:id/editar" element={<ProductsPage />} />
        <Route path="productos/comparar" element={<ProductComparisonPage />} />
        <Route path="mercado" element={<MarketPage />} />
        <Route path="mercado/:id" element={<MarketPage />} />
        <Route path="experimentos" element={<ExperimentsPage />} />
        <Route path="experimentos/:id" element={<ExperimentsPage />} />
        <Route path="datos" element={<DataPage />} />
        <Route path="modelos" element={<ModelsLayout />}>
          <Route index element={<Navigate to="/modelos/entrenamiento" replace />} />
          <Route path="entrenamiento" element={<ModelsTrainingPage />} />
          <Route path="evaluacion" element={<ModelsEvaluationPage />} />
          <Route path="prediccion" element={<ModelsPredictionPage />} />
        </Route>
        <Route path="ml/flujo" element={<ModelsFlowPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}

export function App() {
  return (
    <AppProviders>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProviders>
  )
}
