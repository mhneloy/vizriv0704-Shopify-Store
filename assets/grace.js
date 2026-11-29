(() => {
  let activeInquiry;

  function formatMoney(cents, currency) {
    return new Intl.NumberFormat(document.documentElement.lang || 'en-US', {
      style: 'currency',
      currency
    }).format(cents / 100);
  }

  function readProduct(card) {
    const variant = card.querySelector('[data-grace-variant]')?.selectedOptions[0];
    const amount = variant?.dataset.price || card.dataset.price;
    return {
      title: card.dataset.title,
      variant: variant?.dataset.label || '',
      price: amount === '' ? null : Number(amount),
      currency: card.dataset.currency
    };
  }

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
    form.querySelector('textarea').required = details.kind !== 'Product order';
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
    const isBasket = details.kind === 'Custom basket';
    drawer.querySelector('[data-grace-drawer-title]').textContent = isBasket ? 'Custom basket inquiry' : 'Order inquiry';
    drawer.querySelector('[data-grace-drawer-notice]').textContent = isBasket
      ? 'We’ll confirm pricing, availability and delivery details before payment.'
      : 'We’ll confirm availability, shipping and any applicable taxes before sending payment instructions.';
    const summary = drawer.querySelector('[data-grace-summary]');
    summary.hidden = false;
    summary.querySelector('[data-grace-selection]').textContent = isBasket
      ? details.basket
      : [details.title, details.variant, 'Quantity ' + details.quantity].filter(Boolean).join(' · ');
    const subtotal = summary.querySelector('[data-grace-subtotal]');
    subtotal.hidden = !details.subtotal;
    subtotal.textContent = details.subtotal ? 'Merchandise subtotal ' + details.subtotal : '';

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

      if (details && feedback.dataset.graceFeedback === 'error') {
        const trigger = details.triggerId
          ? document.getElementById(details.triggerId)?.querySelector('[data-grace-inquiry]')
          : null;
        openInquiry(form.closest('[data-grace-contact]'), details, trigger);
      } else if (details) {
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
    const trigger = event.target.closest('[data-grace-inquiry]');
    if (!trigger || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const contact = document.getElementById(trigger.hash.slice(1));
    if (!contact?.matches('[data-grace-contact]')) return;

    let details = { kind: 'Custom basket', basket: trigger.dataset.basket };
    if (trigger.dataset.graceInquiry === 'product') {
      const card = trigger.closest('[data-grace-product]');
      const quantity = card.querySelector('[data-grace-quantity]');
      if (!quantity.reportValidity()) {
        event.preventDefault();
        return;
      }
      const selected = readProduct(card);
      details = {
        kind: 'Product order',
        title: selected.title,
        variant: selected.variant,
        quantity: quantity.value,
        subtotal: Number.isFinite(selected.price) ? formatMoney(selected.price * quantity.valueAsNumber, selected.currency) : '',
        triggerId: card.id
      };
    }
    if (openInquiry(contact, details, trigger)) event.preventDefault();
  });

  document.addEventListener('change', (event) => {
    if (!event.target.matches('[data-grace-variant]')) return;
    const card = event.target.closest('[data-grace-product]');
    const selected = readProduct(card);
    if (Number.isFinite(selected.price)) {
      card.querySelector('[data-grace-unit-price]').textContent = formatMoney(selected.price, selected.currency);
    }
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
