// Losangos da faixa de abertura (Figma, biblioteca Bento), compartilhados pelo
// Dashboard e por PageHero. Estilo em dashboard-bento.css; o pai precisa de
// `position: relative` e `isolation: isolate`.
export default function HeroMotif() {
  return (
    <div className="bento-hero-motif" aria-hidden="true">
      {Array.from({ length: 5 }, (_, index) => (
        <i key={index} style={{ '--motif-step': index }} />
      ))}
    </div>
  );
}
