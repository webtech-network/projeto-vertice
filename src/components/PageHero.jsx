import HeroMotif from './HeroMotif';

// Faixa de abertura de Cursos e Mensagens (specs/platform/design-system-bento.md),
// no mesmo desenho da abertura do Dashboard: rótulo em mono, título serifado e,
// à direita, ações da página. O motivo tem camada própria com overflow:hidden,
// para não cortar popovers abertos a partir das ações.
export default function PageHero({ eyebrow, title, children }) {
  return (
    <header className="ds-hero">
      <HeroMotif />
      <div className="ds-hero-text">
        {eyebrow && <span className="ds-eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
      </div>
      {children && <div className="ds-hero-actions">{children}</div>}
    </header>
  );
}
