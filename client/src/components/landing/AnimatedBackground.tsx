/** Two soft washes that drift slowly behind a section. Decoration only. */
export default function AnimatedBackground({ onDark = false }: { onDark?: boolean }) {
  const tint = onDark ? ["#7FBFA8", "#E0875A"] : ["var(--chart-2)", "var(--accent)"];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div
        className="drift absolute -right-32 -top-40 h-[34rem] w-[34rem] rounded-full opacity-20"
        style={{ background: `radial-gradient(closest-side, ${tint[0]}, transparent)` }}
      />
      <div
        className="drift absolute -bottom-48 -left-32 h-[30rem] w-[30rem] rounded-full opacity-10"
        style={{ background: `radial-gradient(closest-side, ${tint[1]}, transparent)`, animationDelay: "-9s" }}
      />
    </div>
  );
}
