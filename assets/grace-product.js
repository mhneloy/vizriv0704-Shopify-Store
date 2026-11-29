(() => {
  function selectImage(gallery, imageId) {
    const images = [...gallery.querySelectorAll('[data-grace-gallery-image]')];
    if (!images.some(image => image.dataset.graceGalleryImage === imageId)) return false;
    for (const image of images) image.hidden = image.dataset.graceGalleryImage !== imageId;
    for (const thumb of gallery.querySelectorAll('[data-grace-gallery-target]')) {
      if (thumb.dataset.graceGalleryTarget === imageId) thumb.setAttribute('aria-current', 'true');
      else thumb.removeAttribute('aria-current');
    }
    return true;
  }

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const thumbnail = event.target.closest('[data-grace-gallery-target]');
    if (thumbnail && selectImage(thumbnail.closest('[data-grace-gallery]'), thumbnail.dataset.graceGalleryTarget)) {
      event.preventDefault();
    }
  });

  document.addEventListener('change', (event) => {
    if (!event.target.matches('[data-grace-variant]')) return;
    const variant = event.target.selectedOptions[0];
    if (!variant) return;
    const product = event.target.closest('[data-grace-product]');
    product.querySelector('[data-grace-unit-price]').textContent = variant.dataset.price;
    const detailsLink = product.querySelector('[data-grace-view-product]');
    if (detailsLink) {
      const url = new URL(detailsLink.href);
      url.searchParams.set('variant', variant.value);
      detailsLink.href = url;
    }
    if (!product.matches('[data-grace-product-details]')) return;
    const comparePrice = product.querySelector('[data-grace-compare-price]');
    comparePrice.textContent = variant.dataset.comparePrice;
    comparePrice.hidden = !variant.dataset.comparePrice;
    const gallery = product.querySelector('[data-grace-gallery]');
    if (gallery && variant.dataset.image) selectImage(gallery, variant.dataset.image);
    const url = new URL(window.location.href);
    url.searchParams.set('variant', variant.value);
    window.history.replaceState(window.history.state, '', url);
  });
})();
