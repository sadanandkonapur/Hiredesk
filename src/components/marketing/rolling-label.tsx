/**
 * Button label that rolls up to a copy of itself while the parent `group` is hovered.
 * The copy is hidden from assistive technology, so the label is announced once.
 */
export function RollingLabel({ children }: { children: string }) {
  return (
    <span className="relative inline-flex overflow-hidden">
      <span className="transition-transform duration-250 ease-out group-hover:-translate-y-full">{children}</span>
      <span
        aria-hidden="true"
        className="absolute inset-0 translate-y-full transition-transform duration-250 ease-out group-hover:translate-y-0"
      >
        {children}
      </span>
    </span>
  );
}
