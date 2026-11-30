(() => {
  const feedbackKey = 'grace-contact-submission';

  function restoreFeedback() {
    const messages = [...document.querySelectorAll('.grace-form [data-grace-feedback]')];
    if (!messages.length) return;

    const hashTarget = document.getElementById(window.location.hash.slice(1));
    let formId = hashTarget?.matches('.grace-form') ? hashTarget.id : '';
    try {
      formId ||= sessionStorage.getItem(feedbackKey);
      sessionStorage.removeItem(feedbackKey);
    } catch {
      // The Shopify form response is still available when storage is blocked.
    }
    if (!formId) return;

    for (const feedback of messages) {
      if (feedback.closest('.grace-form').id === formId) {
        feedback.focus();
      } else {
        feedback.hidden = true;
        const disclosure = feedback.closest('[data-grace-basket-disclosure]');
        if (disclosure) disclosure.open = false;
      }
    }
  }

  document.addEventListener('submit', (event) => {
    if (!event.target.matches('.grace-form')) return;
    try {
      sessionStorage.setItem(feedbackKey, event.target.id);
    } catch {
      // Shopify includes the form ID in its return link.
    }
  });

  document.addEventListener('click', (event) => {
    for (const menu of document.querySelectorAll('[data-grace-menu][open]')) {
      if (!menu.contains(event.target) || event.target.closest('nav a')) menu.open = false;
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const menu = document.querySelector('[data-grace-menu][open]');
    if (!menu) return;
    menu.open = false;
    menu.querySelector('summary').focus();
  });

  const backToTop = document.querySelector('[data-grace-back-to-top]');
  if (backToTop) {
    function updateBackToTop() {
      const shouldShow = window.scrollY > 240;
      if (backToTop.hidden === shouldShow) backToTop.hidden = !shouldShow;
    }

    window.addEventListener('scroll', updateBackToTop, { passive: true });
    window.addEventListener('pageshow', updateBackToTop);
    backToTop.addEventListener('click', () => {
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      document.querySelector('.grace-header .grace-brand')?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: reducedMotion ? 'instant' : 'smooth' });
    });
    updateBackToTop();
  }

  restoreFeedback();
})();
