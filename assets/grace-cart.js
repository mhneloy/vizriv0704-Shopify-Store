(() => {
  const drawer = document.querySelector('[data-grace-cart]');
  if (!drawer || typeof drawer.showModal !== 'function') return;

  const status = drawer.querySelector('[data-grace-cart-status]');
  const error = drawer.querySelector('[data-grace-cart-error]');
  const fallback = drawer.querySelector('[data-grace-cart-fallback]');
  let trigger;
  let busy = false;
  let cartCurrent = true;

  function openCart(opener) {
    if (drawer.open) return;
    trigger = opener;
    drawer.showModal();
    document.documentElement.classList.add('grace-dialog-open');
  }

  function setBusy(isBusy, message = '') {
    busy = isBusy;
    status.textContent = message;
    fallback.hidden = isBusy || cartCurrent;
    drawer.querySelector('[data-grace-cart-content]').setAttribute('aria-busy', isBusy);
    const checkout = drawer.querySelector('[name="checkout"]');
    if (checkout) checkout.disabled = isBusy || !cartCurrent;
  }

  function showError(message = '') {
    error.textContent = message;
    error.hidden = !message;
  }

  function renderCart(html) {
    if (typeof html !== 'string') return false;
    const page = new DOMParser().parseFromString(html, 'text/html');
    const content = page.querySelector('[data-grace-cart-content]');
    if (!content) return false;

    const note = drawer.querySelector('[data-grace-cart-note]');
    if (note.value !== note.defaultValue) {
      content.querySelector('[data-grace-cart-note]').value = note.value;
    }
    drawer.querySelector('[data-grace-cart-content]').replaceWith(content);
    for (const count of document.querySelectorAll('[data-grace-cart-count]')) {
      count.textContent = content.dataset.count;
      count.hidden = content.dataset.count === '0';
    }
    return true;
  }

  async function refreshCart() {
    const url = new URL(window.location.href);
    url.searchParams.set('section_id', drawer.dataset.sectionId);
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok || !renderCart(await response.text())) throw new Error('Cart unavailable');
  }

  async function updateCart(endpoint, payload, message) {
    showError();
    setBusy(true, message);
    try {
      const response = await fetch(endpoint + '.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          ...payload,
          sections: [drawer.dataset.sectionId],
          sections_url: window.location.pathname + window.location.search
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        showError(typeof result.description === 'string' ? result.description : 'Shopify could not update your cart.');
      }
      if (!response.ok || !renderCart(result.sections?.[drawer.dataset.sectionId])) await refreshCart();
      cartCurrent = true;
    } catch {
      cartCurrent = false;
      showError('Check the cart page to see whether Shopify received your update.');
    } finally {
      setBusy(false);
    }
  }

  document.addEventListener('submit', (event) => {
    const form = event.target;
    if (!form.matches('[data-grace-cart-add]')) return;
    event.preventDefault();
    if (busy || !form.reportValidity()) return;
    const fields = new FormData(form);
    if (!fields.has('id')) return;
    openCart(event.submitter || form.querySelector('button'));
    updateCart(form.action, {
      items: [{ id: Number(fields.get('id')), quantity: Number(fields.get('quantity')) }]
    }, 'Adding to cart…');
  });

  document.addEventListener('change', (event) => {
    if (!event.target.matches('[data-grace-variant]')) return;
    const option = event.target.selectedOptions[0];
    if (!option) return;
    const card = event.target.closest('[data-grace-product]');
    const formatter = new Intl.NumberFormat(document.documentElement.lang || 'en-US', {
      style: 'currency',
      currency: card.dataset.currency
    });
    card.querySelector('[data-grace-unit-price]').textContent = formatter.format(Number(option.dataset.price) / 100);
  });

  document.addEventListener('click', async (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const opener = event.target.closest('[data-grace-cart-open]');
    if (!opener) return;
    event.preventDefault();
    openCart(opener);
    if (busy) return;
    showError();
    setBusy(true, 'Loading cart…');
    try {
      await refreshCart();
      cartCurrent = true;
    } catch {
      cartCurrent = false;
      showError('Your cart could not be loaded. Open the cart page to continue.');
    } finally {
      setBusy(false);
    }
  });

  drawer.addEventListener('click', async (event) => {
    if (event.target === drawer || event.target.closest('[data-grace-cart-close]')) {
      drawer.close();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const remove = event.target.closest('[data-grace-cart-remove]');
    if (!remove) return;
    event.preventDefault();
    if (busy) return;
    await updateCart(drawer.dataset.changeUrl, { id: remove.dataset.graceCartRemove, quantity: 0 }, 'Updating cart…');
    if (!remove.isConnected && drawer.open) drawer.querySelector('[data-grace-cart-close]').focus();
  });

  drawer.addEventListener('close', () => {
    document.documentElement.classList.remove('grace-dialog-open');
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
  });
})();
