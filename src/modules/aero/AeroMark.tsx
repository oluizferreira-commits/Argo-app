/**
 * Símbolo do ARGO Aeroagrícola: drone agrícola de frente (hélices, braços, tanque, barra de pulverização
 * com bicos e gotas, trem de pouso). Traço na cor do texto (branco sobre preto).
 */
export function AeroMark({ size = 120, className }: { size?: number; className?: string }) {
  const drops = (x: number) => (
    <g key={x} fill="currentColor" stroke="none">
      <rect x={x - 2.5} y={73} width={5} height={6} rx={1} />
      <circle cx={x - 4} cy={85} r={1.7} />
      <circle cx={x} cy={85} r={1.7} />
      <circle cx={x + 4} cy={85} r={1.7} />
      <circle cx={x - 6.5} cy={92} r={1.7} />
      <circle cx={x} cy={92} r={1.7} />
      <circle cx={x + 6.5} cy={92} r={1.7} />
    </g>
  )
  return (
    <svg className={className} width={size} height={(size * 132) / 240} viewBox="0 0 240 132" fill="none" stroke="currentColor" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {/* hélices */}
      <path d="M10 20 Q50 13 90 20 Q50 25 10 20Z" fill="currentColor" stroke="none" />
      <path d="M150 20 Q190 13 230 20 Q190 25 150 20Z" fill="currentColor" stroke="none" />
      {/* motores */}
      <path d="M50 20v4M190 20v4" />
      <rect x={40} y={26} width={20} height={13} rx={3} />
      <rect x={180} y={26} width={20} height={13} rx={3} />
      {/* braços */}
      <path d="M50 39v4q0 10 12 12l32 4M190 39v4q0 10-12 12l-32 4" />
      {/* corpo */}
      <path d="M94 54 106 45h28l12 9-12 9h-28Z" />
      {/* tanque */}
      <path d="M110 63v6M130 63v6" />
      <rect x={100} y={69} width={40} height={30} rx={11} />
      <path d="M126 79h6M126 85h6M126 91h6" strokeWidth={3.5} />
      {/* barra de pulverização */}
      <path d="M26 70h74M140 70h74" />
      {[40, 58, 76, 164, 182, 200].map(drops)}
      {/* trem de pouso */}
      <path d="M104 96 90 124M136 96l14 28M82 124h16M142 124h16" />
    </svg>
  )
}

/** Marca completa: símbolo + "ΛRGO" + "Aeroagrícola". */
export function AeroWordmark({ size = 'm' }: { size?: 'm' | 'l' }) {
  return (
    <span className={`ae-word ae-word-${size}`}>
      <span className="ae-word-argo">ΛRGO</span>
      <span className="ae-word-sub">Aeroagrícola</span>
    </span>
  )
}
