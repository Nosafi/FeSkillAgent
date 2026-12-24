const slides = [...document.querySelectorAll(".slide")];
let current = Math.max(
  0,
  Math.min(slides.length - 1, Number(location.hash.slice(1)) || 0),
);
const counter = document.querySelector("[data-counter]");
function render() {
  slides.forEach((slide, index) =>
    slide.classList.toggle("active", index === current),
  );
  history.replaceState(null, "", `#${current}`);
  if (counter) counter.textContent = `${current + 1} / ${slides.length}`;
}
function go(next) {
  current = Math.max(0, Math.min(slides.length - 1, next));
  render();
}
document
  .querySelector("[data-prev]")
  ?.addEventListener("click", () => go(current - 1));
document
  .querySelector("[data-next]")
  ?.addEventListener("click", () => go(current + 1));
document
  .querySelector("[data-print]")
  ?.addEventListener("click", () => window.print());
document.addEventListener("keydown", (event) => {
  if (["ArrowRight", "ArrowDown", "PageDown", " "].includes(event.key)) {
    event.preventDefault();
    go(current + 1);
  }
  if (["ArrowLeft", "ArrowUp", "PageUp"].includes(event.key)) {
    event.preventDefault();
    go(current - 1);
  }
  if (event.key === "Home") go(0);
  if (event.key === "End") go(slides.length - 1);
});
window.addEventListener("beforeprint", () =>
  slides.forEach((slide) => slide.classList.add("active")),
);
window.addEventListener("afterprint", render);
render();
