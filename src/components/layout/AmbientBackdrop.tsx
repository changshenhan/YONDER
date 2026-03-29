export function AmbientBackdrop() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-paper"
    >
      <div className="bg-noise absolute inset-0 opacity-[0.18]" />
      <div className="absolute -left-1/4 top-[-15%] h-[50vmin] w-[50vmin] rounded-full bg-ember/[0.07] blur-[100px] animate-drift" />
      <div className="absolute bottom-[-20%] right-[-8%] h-[55vmin] w-[55vmin] rounded-full bg-dusk/[0.06] blur-[120px] animate-breathe" />
      <div className="absolute inset-0 bg-gradient-to-b from-paper via-paper/80 to-[#f3f1ed]" />
    </div>
  );
}
