/**
 * Miniatura do contorno real do talhão (desenhado no mapa). Só aparece quando há contorno cadastrado.
 */
export function FieldShape({ ring, className, testId }: { ring: [number, number][]; className?: string; testId?: string }) {
  const lat0 = ring.reduce((t, p) => t + p[1], 0) / ring.length
  const k = Math.cos((lat0 * Math.PI) / 180)
  const pts = ring.map(([lng, lat]) => [lng * k, -lat] as const)
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  const span = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY) || 1
  const w = (Math.max(...xs) - minX) / span
  const h = (Math.max(...ys) - minY) / span
  const pad = 12
  const size = 100 - pad * 2
  const ox = pad + ((1 - w) * size) / 2
  const oy = pad + ((1 - h) * size) / 2
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${(ox + ((x - minX) / span) * size).toFixed(2)} ${(oy + ((y - minY) / span) * size).toFixed(2)}`).join(' ') + 'Z'
  return (
    <svg className={className} viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Contorno do talhão" data-testid={testId}>
      <defs>
        <pattern id="ae-rows" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)">
          <line x1="0" y1="0" x2="0" y2="5" stroke="rgb(255 255 255 / 22%)" strokeWidth="0.8" />
        </pattern>
      </defs>
      <path d={d} fill="url(#ae-rows)" />
      <path d={d} fill="rgb(255 255 255 / 6%)" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  )
}
