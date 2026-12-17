// Rotas que já adotaram o Design System Bento (ADR-0033): o escopo .ds-bento
// remapeia os tokens legados para os --ds-* de src/app/design-system.css.
// `.courses-bento` isola a paleta e os cartões refinados exclusivamente em /courses.
export default function BentoScopeLayout({ children }) {
  return <div className="ds-bento courses-bento">{children}</div>;
}
