// Faixa de abertura do Design System Bento (specs/platform/design-system-bento.md):
// rótulo de contexto em mono, título serifado e, à direita, ações da página
// (ex.: InfoHint). Os losangos decorativos ficam numa camada própria com
// overflow:hidden, para não cortar popovers abertos a partir das ações.
export default function PageHero({ eyebrow, title, subtitle, children }) {
  return (
    <header className="ds-hero">
      <span className="ds-hero-decor" aria-hidden="true" />
      <div className="ds-hero-text">
        {eyebrow && <span className="ds-eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {subtitle && <p className="ds-hero-subtitle">{subtitle}</p>}
      </div>
      {children && <div className="ds-hero-actions">{children}</div>}
    </header>
  );
}
