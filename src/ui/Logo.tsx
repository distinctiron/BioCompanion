/** The stylised plant: a stem with two leaves and a bud, in the brand colour. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg className="logo" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path d="M16 29V13" stroke="var(--brand)" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <path d="M16 20C16 14 11 11 5 11C5 17 10 20 16 20Z" fill="var(--brand)" />
      <path d="M16 16C16 10 21 6 27 6C27 12 22 16 16 16Z" fill="var(--brand)" opacity="0.75" />
      <circle cx="16" cy="9.5" r="2.6" fill="var(--accent)" />
    </svg>
  );
}
