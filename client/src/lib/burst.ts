/** Small shapes from the brand, thrown once from an element. Nothing for people who asked for less motion. */
const SHAPES = [
  '<path d="M10 1 18 5.5v9L10 19 2 14.5v-9z"/>',
  '<path d="m2 11 5 5L18 4" fill="none" stroke-width="5"/>',
  '<rect x="1" y="4" width="18" height="12" rx="2"/>',
  '<circle cx="10" cy="10" r="7"/>',
];
const COLORS = ["#FFC53D", "#4FE0A0", "#FFFFFF", "#FF9E80"];

export function burst(from: Element | null | undefined, count = 18) {
  if (!from || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const box = from.getBoundingClientRect();
  for (let i = 0; i < count; i++) {
    const bit = document.createElement("span");
    const angle = Math.random() * Math.PI * 2;
    const reach = 70 + Math.random() * 130;
    const time = 900 + Math.random() * 600;
    const color = COLORS[i % 4];
    bit.className = "hx-bit";
    bit.setAttribute("aria-hidden", "true");
    bit.style.cssText = `left:${box.left + box.width / 2}px;top:${box.top + box.height / 2}px;--x:${Math.cos(angle) * reach}px;--y:${Math.sin(angle) * reach + 60}px;--r:${Math.random() * 540 - 270}deg;--d:${time}ms`;
    bit.innerHTML = `<svg width="${12 + (i % 3) * 4}" viewBox="0 0 20 20" fill="${color}" stroke="${i % 4 === 1 ? color : "#10201A"}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${SHAPES[i % 4]}</svg>`;
    document.body.append(bit);
    setTimeout(() => bit.remove(), time + 100);
  }
}
