const year = document.querySelector("[data-year]");
if (year) year.textContent = new Date().getFullYear();

/* --------------------------------------------------------------------------
  2. Carousel — used by BOTH the product gallery and the testimonials
  The track is a CSS scroll-snap container, so swiping, momentum and snapping
  are handled by the browser. JavaScript only has two jobs:
    a) scroll to slide N when a thumbnail / dot is clicked
    b) work out which slide is showing and mark its button aria-current
  -------------------------------------------------------------------------- */
function initCarousel(root) {
  const track = root.querySelector("[data-carousel-track]");
  const buttons = [...root.querySelectorAll("[data-carousel-go]")];
  if (!track) return;

  const slideCount = track.children.length;
  let current = 0;

  function goTo(index) {
    track.scrollTo({
      left: index * track.clientWidth,
      behavior: "auto",
      // behavior: prefersReducedMotion.matches ? 'auto' : 'smooth',
    });
  }

  function markCurrent(index) {
    current = index;
    for (const button of buttons) {
      const isCurrent = Number(button.dataset.carouselGo) === index;
      button.setAttribute("aria-current", String(isCurrent));
    }
  }

  for (const button of buttons) {
    button.addEventListener("click", () =>
      goTo(Number(button.dataset.carouselGo)),
    );
  }

  // Scroll events fire many times per frame; requestAnimationFrame throttles
  // the work to once per paint.
  let ticking = false;
  track.addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const index = Math.round(track.scrollLeft / track.clientWidth);
      if (index !== current) markCurrent(index);
      ticking = false;
    });
  });

  // Arrow keys move between slides when the track itself has focus.
  track.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight") goTo(Math.min(current + 1, slideCount - 1));
    if (event.key === "ArrowLeft") goTo(Math.max(current - 1, 0));
  });

  markCurrent(0);

  // Optional autoplay: <div data-carousel data-carousel-autoplay="5000">
  const delay = Number(root.dataset.carouselAutoplay);
  if (!delay || prefersReducedMotion.matches) return;

  let timer = null;
  const start = () => {
    stop();
    timer = setInterval(() => goTo((current + 1) % slideCount), delay);
  };
  const stop = () => clearInterval(timer);

  // Never move content out from under someone who is reading or tabbing.
  root.addEventListener("pointerenter", stop);
  root.addEventListener("pointerleave", start);
  root.addEventListener("focusin", stop);
  root.addEventListener("focusout", start);
  document.addEventListener("visibilitychange", () =>
    document.hidden ? stop() : start(),
  );
  start();
}

document.querySelectorAll("[data-carousel]").forEach(initCarousel);