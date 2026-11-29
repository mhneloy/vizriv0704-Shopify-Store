(() => {
  let activeInquiry;

  function configureForm(form, details = {}) {
    for (const field of form.querySelectorAll('[data-grace-field]')) {
      field.value = details[field.dataset.graceField] || '';
      field.disabled = field.value === '';
    }

    const basketFields = form.querySelector('[data-grace-fields="basket"]');
    const deliveryFields = form.querySelector('[data-grace-fields="delivery"]');
    const isInquiry = Boolean(details.kind);
    form.querySelector('[data-grace-fields="general"]').hidden = isInquiry;
    form.querySelector('[data-grace-fields="general"] input').disabled = isInquiry;
    basketFields.hidden = basketFields.disabled = details.kind !== 'Custom basket';
    deliveryFields.hidden = deliveryFields.disabled = !isInquiry;
    form.querySelector('[data-grace-submit]').textContent = isInquiry ? 'Send Inquiry' : 'Send Message';
  }

  function openInquiry(contact, details, trigger) {
    const drawer = contact.querySelector('[data-grace-drawer]');
    if (!drawer || typeof drawer.showModal !== 'function') return false;
    if (activeInquiry) {
      const previousDrawer = activeInquiry.drawer;
      previousDrawer.close();
      restoreInquiry(previousDrawer);
    }
    const home = contact.querySelector('[data-grace-form-home]');
    const form = home.querySelector('.grace-form');
    if (!form) return false;
    const summary = drawer.querySelector('[data-grace-summary]');
    summary.hidden = false;
    summary.querySelector('[data-grace-selection]').textContent = details.basket;

    configureForm(form, details);
    drawer.querySelector('[data-grace-form-target]').append(form);
    activeInquiry = { drawer, home, form, trigger, details };
    drawer.showModal();
    document.documentElement.classList.add('grace-dialog-open');
    return true;
  }

  function restoreInquiry(drawer) {
    if (activeInquiry?.drawer !== drawer) return;
    const { home, form, trigger } = activeInquiry;
    activeInquiry = undefined;
    home.append(form);
    configureForm(form);
    document.documentElement.classList.remove('grace-dialog-open');
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
  }

  function setInquiryState(form, details) {
    try {
      const key = 'grace-inquiry:' + form.id;
      if (details) sessionStorage.setItem(key, JSON.stringify(details));
      else sessionStorage.removeItem(key);
    } catch {
      // The form still works when session storage is blocked.
    }
  }

  function restoreFeedback() {
    const formId = window.location.hash.slice(1);
    for (const feedback of document.querySelectorAll('[data-grace-feedback]')) {
      const form = feedback.closest('.grace-form');
      if (formId.startsWith('GraceContact-') && form.id !== formId) {
        feedback.hidden = true;
        continue;
      }
      if (form.id !== formId && !window.location.search.includes('contact_posted=true')) continue;

      let details;
      try {
        details = JSON.parse(sessionStorage.getItem('grace-inquiry:' + form.id) || 'null');
      } catch {
        details = null;
      }

      if (details?.kind === 'Custom basket' && feedback.dataset.graceFeedback === 'error') {
        const trigger = [...document.querySelectorAll('[data-grace-inquiry="basket"]')]
          .find(link => link.dataset.basket === details.basket);
        openInquiry(form.closest('[data-grace-contact]'), details, trigger);
      } else if (details?.kind === 'Custom basket') {
        feedback.textContent = 'Your inquiry was sent. We’ll reply by email.';
      }
      setInquiryState(form);
      feedback.focus();
    }
  }

  function closeMenu(menu, restoreFocus = false) {
    menu.open = false;
    if (restoreFocus) menu.querySelector('summary').focus();
  }

  document.addEventListener('click', (event) => {
    for (const menu of document.querySelectorAll('[data-grace-menu][open]')) {
      if (!menu.contains(event.target) || event.target.closest('nav a')) closeMenu(menu);
    }
    if (activeInquiry && (event.target === activeInquiry.drawer || event.target.closest('[data-grace-close]'))) {
      activeInquiry.drawer.close();
      return;
    }
    const trigger = event.target.closest('[data-grace-inquiry="basket"]');
    if (!trigger || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const contact = document.getElementById(trigger.hash.slice(1));
    if (!contact?.matches('[data-grace-contact]')) return;

    const details = { kind: 'Custom basket', basket: trigger.dataset.basket };
    if (openInquiry(contact, details, trigger)) event.preventDefault();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const menu = document.querySelector('[data-grace-menu][open]');
    if (menu) closeMenu(menu, true);
  });

  document.addEventListener('close', (event) => restoreInquiry(event.target), true);
  document.addEventListener('submit', (event) => {
    if (!event.target.matches('.grace-form')) return;
    setInquiryState(event.target, activeInquiry?.form === event.target ? activeInquiry.details : undefined);
  });
  document.addEventListener('shopify:section:unload', (event) => {
    if (activeInquiry && event.target.contains(activeInquiry.drawer)) {
      activeInquiry.drawer.close();
      restoreInquiry(activeInquiry.drawer);
    }
  });
  restoreFeedback();
})();
