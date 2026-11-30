/* ==========================================================================
   Snack'n Waffles — product page behaviour (vanilla JS, no dependencies)

   Everything hooks onto data-* attributes, never onto styling classes, so the
   same file drives both the plain-CSS and the Tailwind versions of the page.

   State is written back to the DOM as ARIA attributes (aria-current,
   aria-expanded, aria-invalid) and the CSS styles those attributes.

   Things that deliberately need NO JavaScript:
     - mega menu            -> :hover / :focus-within
     - accordion            -> <details name="..."> / <summary>
     - mobile sub-menus     -> <details> / <summary>
     - hero bounce-in       -> CSS @keyframes
   ========================================================================== */

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/* --------------------------------------------------------------------------
   1. Mobile menu — a native <dialog>
   showModal() gives us the backdrop, focus trapping and Esc-to-close for free.
   -------------------------------------------------------------------------- */
function initMobileMenu() {
  const dialog = document.querySelector('[data-menu]');
  const openButton = document.querySelector('[data-menu-open]');
  if (!dialog || !openButton) return;

  openButton.addEventListener('click', () => {
    dialog.showModal();
    openButton.setAttribute('aria-expanded', 'true');
  });

  dialog.querySelector('[data-menu-close]')?.addEventListener('click', () => dialog.close());

  // "close" fires for the close button, the Esc key and form[method=dialog].
  dialog.addEventListener('close', () => openButton.setAttribute('aria-expanded', 'false'));

  // If the viewport grows wide enough for the full nav bar, don't leave it open.
  window.matchMedia('(min-width: 80rem)').addEventListener('change', (event) => {
    if (event.matches && dialog.open) dialog.close();
  });
}

/* --------------------------------------------------------------------------
   2. Carousel — used by BOTH the product gallery and the testimonials
   The track is a CSS scroll-snap container, so swiping, momentum and snapping
   are handled by the browser. JavaScript only has two jobs:
     a) scroll to slide N when a thumbnail / dot is clicked
     b) work out which slide is showing and mark its button aria-current
   -------------------------------------------------------------------------- */
function initCarousel(root) {
  const track = root.querySelector('[data-carousel-track]');
  const buttons = [...root.querySelectorAll('[data-carousel-go]')];
  if (!track) return;

  const slideCount = track.children.length;
  let current = 0;

  function goTo(index) {
    track.scrollTo({
      left: index * track.clientWidth,
      behavior: prefersReducedMotion.matches ? 'auto' : 'smooth',
    });
  }

  function markCurrent(index) {
    current = index;
    for (const button of buttons) {
      const isCurrent = Number(button.dataset.carouselGo) === index;
      button.setAttribute('aria-current', String(isCurrent));
    }
  }

  for (const button of buttons) {
    button.addEventListener('click', () => goTo(Number(button.dataset.carouselGo)));
  }

  // Scroll events fire many times per frame; requestAnimationFrame throttles
  // the work to once per paint.
  let ticking = false;
  track.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const index = Math.round(track.scrollLeft / track.clientWidth);
      if (index !== current) markCurrent(index);
      ticking = false;
    });
  });

  // Arrow keys move between slides when the track itself has focus.
  track.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight') goTo(Math.min(current + 1, slideCount - 1));
    if (event.key === 'ArrowLeft') goTo(Math.max(current - 1, 0));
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
  root.addEventListener('pointerenter', stop);
  root.addEventListener('pointerleave', start);
  root.addEventListener('focusin', stop);
  root.addEventListener('focusout', start);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  start();
}

/* --------------------------------------------------------------------------
   3. Parallax banner
   The image is taller than its frame (CSS: height 130%, top -15%). As the
   frame travels up the viewport we slide the image the opposite way by up to
   15% of the frame height, so it appears to move slower than the page.
   -------------------------------------------------------------------------- */
function initParallax() {
  const frames = [...document.querySelectorAll('[data-parallax]')];
  if (!frames.length || prefersReducedMotion.matches) return;

  const RANGE = 0.15; // must match the extra image height in the CSS
  let ticking = false;

  function update() {
    for (const frame of frames) {
      const image = frame.querySelector('img');
      const rect = frame.getBoundingClientRect();
      if (!image || rect.bottom < 0 || rect.top > window.innerHeight) continue;

      // 0 when the frame's top edge enters at the bottom of the viewport,
      // 1 when its bottom edge leaves at the top.
      const progress = (window.innerHeight - rect.top) / (window.innerHeight + rect.height);
      const offset = (progress - 0.5) * 2 * RANGE * rect.height;
      image.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
    }
    ticking = false;
  }

  const requestUpdate = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  };

  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', requestUpdate);
  update();
}

/* --------------------------------------------------------------------------
   4. Newsletter form — client-side validation with an accessible message
   The form has `novalidate` so we control the wording and styling, but we
   still lean on the browser's own email check via input.validity.
   -------------------------------------------------------------------------- */
function initNewsletter() {
  const form = document.querySelector('[data-newsletter]');
  if (!form) return;

  const input = form.querySelector('input[type="email"]');
  const message = form.querySelector('[data-newsletter-message]');

  function show(text, isError) {
    message.textContent = text;
    message.dataset.state = isError ? 'error' : 'success';
    input.setAttribute('aria-invalid', String(isError));
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault(); // no backend in this project

    if (input.validity.valueMissing) {
      show('Please enter your email address.', true);
      input.focus();
    } else if (input.validity.typeMismatch) {
      show('That doesn’t look like a valid email address.', true);
      input.focus();
    } else {
      show('Thanks for subscribing!', false);
      form.reset();
    }
  });

  // Clear the error as soon as the person starts fixing it.
  input.addEventListener('input', () => {
    if (input.getAttribute('aria-invalid') === 'true') {
      message.textContent = '';
      input.removeAttribute('aria-invalid');
    }
  });
}

/* --------------------------------------------------------------------------
   Boot
   -------------------------------------------------------------------------- */
initMobileMenu();
document.querySelectorAll('[data-carousel]').forEach(initCarousel);
initParallax();
initNewsletter();

const year = document.querySelector('[data-year]');
if (year) year.textContent = new Date().getFullYear();
