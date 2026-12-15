import type { FootwearCategory } from '@/shared/api'

interface FootwearGlyphProps {
  category: FootwearCategory
  className?: string
}

/**
 * 10 ilustraciones SVG propias y diferenciadas para cada categoría de calzado.
 * Trazo geométrico consistente (strokeWidth 2) sin dependencias externas.
 */
export function FootwearGlyph({ category, className = 'h-12 w-20' }: FootwearGlyphProps) {
  switch (category) {
    case 'running':
      // Perfil aerodinámico con suela curva elevada en punta y talón
      return (
        <svg viewBox="0 0 88 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M10 31c1-6 4-15 8-17 4 5 11 7 19 6l8-6c6 8 15 12 28 13 4 .5 6 3 5 6.5-10 3-36 3.5-65 1.5-2.2-.2-3.2-1.8-3-4Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M11 35c18 2.5 46 2 66-1.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M29 22l7 4M36 19l6 3.5M43 17l5 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      )
    case 'deportivo':
      // Zapatilla court de suela plana gruesa y cuello acolchado
      return (
        <svg viewBox="0 0 88 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 31V14c5 3.5 11 5 18 4l7-5c6 6 14 10 27 11 5 .5 8 3 8 7H12Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect x="11" y="31" width="62" height="6" rx="2" stroke="currentColor" strokeWidth="2" />
          <path d="M24 23h16M30 27h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      )
    case 'casual':
      // Slip-on / mocasín ligero de líneas limpias sin cordones
      return (
        <svg viewBox="0 0 88 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 32V19c6 4 16 5 26 2 7-2 12-4 17-3 7 4 14 7 21 9 2.5.8 3.5 2.8 3 5H12Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M12 36h67" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M40 20c3 3 6 4 10 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      )
    case 'urbano':
      // Sneaker chunky / streetwear de caña media y suela esculpida
      return (
        <svg viewBox="0 0 88 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M14 30V10h12c3 4 7 6 12 5l6-4c6 6 13 10 25 11 4.5.5 7 3.5 7 8H14Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M12 30h65v5c0 1.5-1.2 2.5-2.8 2.5H52l-5-2.5H34l-4 2.5H14.5A2.5 2.5 0 0 1 12 35v-5Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M22 17h10M24 22h12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      )
    case 'formal':
      // Zapato Derby / Oxford con tacón definido y puntera estilizada
      return (
        <svg viewBox="0 0 88 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M11 31V18c6 3.5 13 3.5 20 0l6-3.5c8 5.5 21 7 34 9.5 4 .8 6 3 5.5 7H32v-2.5H11Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M11 31h19v5H11v-5ZM30 31h46.5v2.5H30" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M38 19l5 3M43 17l5 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      )
    case 'outdoor':
      // Zapato de trail / senderismo con tacos marcados y puntera reforzada
      return (
        <svg viewBox="0 0 88 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 31V13l10 2c4 2 9 2 14-1l6-3c6 7 15 10 27 11 5 .6 8 3.5 8 9H12Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M62 23c4 2 7 5 8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path
            d="M12 34h65M16 34v4M25 34v4M34 34v4M43 34v4M52 34v4M61 34v4M70 34v4"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      )
    case 'botas':
      // Bota de caña alta con ojales y tacón robusto
      return (
        <svg viewBox="0 0 88 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M18 6h18v15c6 3 16 4 30 6 5 .8 8 3.8 8 8H16V8a2 2 0 0 1 2-2Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M16 35h20v5H16v-5ZM36 35h38v4H36" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M31 11h5M31 16h5M31 21h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      )
    case 'sandalias':
      // Sandalia ergonómica abierta con doble correa y plantilla anatómica
      return (
        <svg viewBox="0 0 88 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M11 33c18 5 46 5 66-1 2-.6 2.5 3 .5 4.2-21 5.5-48 5.5-67 .5-1.5-.4-1.2-4.2.5-3.7Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M24 34c4-11 16-14 27-6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M44 35c5-9 14-10 21-3" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      )
    case 'trabajo':
      // Botín industrial con puntera de seguridad marcada y suela dieléctrica
      return (
        <svg viewBox="0 0 88 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M15 10h20v12c6 2.5 16 3 29 4.5 6 .8 10 4 10 8.5H14V11a1 1 0 0 1 1-1Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M58 26c6 1 11 4 12 9" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="13" y="35" width="62" height="5.5" rx="1.5" stroke="currentColor" strokeWidth="2" />
          <path d="M22 35v5.5M34 35v5.5M46 35v5.5M58 35v5.5" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      )
    case 'especializado':
      // Calzado de competición con placa de carbono visible en mediasuela
      return (
        <svg viewBox="0 0 88 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M9 28c2-6 5-14 9-16 4 5 11 7 18 5l8-5c7 7 17 11 31 12 4 .4 5.5 2.5 4.5 5.5-12 3.5-40 4.5-68 2-2-.2-3-1.6-2.5-3.5Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M12 33c19 3 45 2.5 67-3" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M22 36c17 2.5 39 1.5 56-3" stroke="currentColor" strokeWidth="1.6" strokeDasharray="4 3" strokeLinecap="round" />
        </svg>
      )
  }
}
