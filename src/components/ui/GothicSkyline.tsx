/**
 * Silueta de una ciudad gótica (torres, agujas y gárgolas genéricas) para decorar
 * cabeceras. Dibujo propio; se tiñe con `currentColor`.
 */
export function GothicSkyline({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 120" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden fill="currentColor">
      <path d="M0 120V92h14V78h8v-9h6v9h8v42zM40 120V64l7-12 7 12v56zM58 120V84h10V70h4V56l3-10 3 10v14h4v14h10v36zM96 120V40l3-6V22l2-8 2 8v12l3 6v80zM112 120V76h16V60l8-14 8 14v16h14v44zM162 120V88h6V72h20v16h6v32zM198 120V30l4-8V8l3-8 3 8v14l4 8v90zM218 120V70l10-10 10 10v50zM242 120V82h8V52l6-10 6 10v30h8v38zM274 120V60h4V44l5-14 5 14v16h4v60zM296 120V86h22V68h6V56l4-8 4 8v12h6v18h12v34zM354 120V74l8-14 8 14v46zM374 120V92h10V80h6v-8l4-8 4 8v56z" />
      <rect x="0" y="116" width="400" height="4" />
      <g fill="#070607" opacity=".85">
        <rect x="101" y="52" width="3" height="6" rx="1.5" />
        <rect x="101" y="70" width="3" height="6" rx="1.5" />
        <rect x="203" y="44" width="3" height="7" rx="1.5" />
        <rect x="203" y="64" width="3" height="7" rx="1.5" />
        <rect x="134" y="82" width="4" height="6" rx="2" />
        <rect x="282" y="74" width="3" height="6" rx="1.5" />
      </g>
    </svg>
  );
}
