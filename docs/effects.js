(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // Cards slide in as they scroll into view.
  const seen = new IntersectionObserver(list => list.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add("in"); seen.unobserve(e.target); }
  }), { threshold: 0.08 });
  const watch = () => document.querySelectorAll(".chart-card,.method-grid .panel,.metric").forEach(el => {
    if (!el.classList.contains("reveal")) { el.classList.add("reveal"); seen.observe(el); }
  });
  watch();
  new MutationObserver(watch).observe(document.getElementById("metrics"), { childList: true });
  // Tilt and spotlight follow the mouse.
  if (!matchMedia("(hover: hover)").matches) return;
  document.addEventListener("pointermove", e => {
    const card = e.target.closest(".hero-fact,.chart-card,.method-grid .panel,.metric,.move-card");
    document.querySelectorAll(".tilting").forEach(c => { if (c !== card) { c.classList.remove("tilting"); c.style.transform = ""; } });
    if (!card) return;
    const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    card.classList.add("tilting");
    card.style.setProperty("--mx", x * 100 + "%");
    card.style.setProperty("--my", y * 100 + "%");
    card.style.transform = `perspective(800px) rotateX(${(0.5 - y) * 6}deg) rotateY(${(x - 0.5) * 6}deg) translateY(-4px)`;
  });
})();
