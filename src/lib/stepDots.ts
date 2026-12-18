// Step dots (globals.css, "Step dots"): the current slide's dot fills over the time
// until the next slide (`ms`). With `fill` false the bar just stays full: the slider
// is waiting (off screen, or held by a hover or an open graphic) and moves on as soon
// as it can.
export function fillStepDots(dots: HTMLElement | null, ms: number, fill = true) {
  if (!dots) return;
  dots.style.setProperty("--dur", `${ms}ms`);
  dots.classList.remove("run");
  if (!fill) return;
  void dots.offsetWidth; // restart the fill from empty
  dots.classList.add("run");
}
