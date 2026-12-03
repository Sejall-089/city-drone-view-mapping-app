// Small UI helpers: toasts, captions, element lookup.
export const $ = (sel) => document.querySelector(sel);

let toastTimer;
export function toast(message, ms = 3500) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

export function caption(text) {
  const el = $('#caption');
  el.textContent = text ?? '';
  el.hidden = !text;
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/** Attach search-as-you-type suggestions to an input. */
export function attachAutocomplete(input, list, { search, onSelect }) {
  let timer;
  let seq = 0;
  let items = [];
  let active = -1;

  const close = () => {
    list.hidden = true;
    active = -1;
  };
  const render = () => {
    list.innerHTML = items
      .map(
        (p, i) =>
          `<li role="option" data-i="${i}" class="${i === active ? 'active' : ''}"><strong>${escapeHtml(p.name)}</strong><span>${escapeHtml(p.address || '')}</span></li>`,
      )
      .join('');
    list.hidden = items.length === 0;
  };
  const choose = (i) => {
    const p = items[i];
    if (!p) return;
    input.value = p.name;
    close();
    onSelect(p);
  };
  const run = async (immediate) => {
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < 3) {
      items = [];
      render();
      return;
    }
    const go = async () => {
      const mine = ++seq;
      list.hidden = false;
      list.innerHTML = '<li class="muted">Searching…</li>';
      try {
        const results = await search(q);
        if (mine !== seq) return;
        items = results;
        active = -1;
        render();
        if (!results.length) {
          list.innerHTML = '<li class="muted">No places found</li>';
          list.hidden = false;
        }
        if (immediate && results.length) choose(0);
      } catch (err) {
        if (mine !== seq) return;
        list.innerHTML = `<li class="muted">${escapeHtml(err.message || 'Search failed')}</li>`;
      }
    };
    if (immediate) go();
    else timer = setTimeout(go, 450);
  };

  input.addEventListener('input', () => run(false));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!items.length) return;
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      render();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (active >= 0) choose(active);
      else if (items.length && !list.hidden) choose(0);
      else run(true);
    } else if (e.key === 'Escape') {
      close();
    }
  });
  list.addEventListener('mousedown', (e) => {
    const li = e.target.closest('li[data-i]');
    if (li) {
      e.preventDefault();
      choose(Number(li.dataset.i));
    }
  });
  input.addEventListener('blur', () => setTimeout(close, 150));
}
