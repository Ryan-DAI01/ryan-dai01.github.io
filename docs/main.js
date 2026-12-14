(() => {
  'use strict';
  const records = JSON.parse(document.getElementById('publication-data').textContent);
  const byId = new Map(records.map(p => [p.id, p]));
  const rows = [...document.querySelectorAll('.publication-row')];
  const rowById = new Map(rows.map(row => [row.dataset.id, row]));
  const list = document.getElementById('publication-list');
  const yearGroups = [...list.children].map(section => ({
    section, container: section.lastElementChild, rows: [...section.querySelectorAll('.publication-row')]
  }));
  const form = document.getElementById('filters');
  const search = document.getElementById('publication-search');
  const year = document.getElementById('year-filter');
  const sort = document.getElementById('publication-sort');
  const firstAuthor = document.getElementById('first-author');
  const reset = document.getElementById('reset-filters');
  const count = document.getElementById('result-count');
  const normalize = text => text.toLowerCase().replace(/[.‐‑–—-]/g, '');
  const index = new Map(records.map(p => [p.id, {
    first: p.authors.split(', ')[0] === 'Y Dai' || p.equalContribution?.includes('Y Dai'),
    text: normalize([p.title, p.authors, p.displayAuthors, p.venue, p.short, p.year,
      p.selected?.description, 'Yixiang Dai'].join(' '))
  }]));

  function renderOrder() {
    if (sort.value === 'recent') {
      for (const group of yearGroups) group.container.replaceChildren(...group.rows);
      list.replaceChildren(...yearGroups.map(group => group.section));
    } else {
      const ordered = [...records];
      if (sort.value === 'cited') {
        ordered.sort((a, b) => (b.citations ?? -1) - (a.citations ?? -1));
      }
      list.replaceChildren(...ordered.map(p => rowById.get(p.id)));
    }
    filter();
  }

  function filter() {
    const terms = normalize(search.value).trim().split(/\s+/);
    let visible = 0;
    for (const row of rows) {
      const paper = byId.get(row.dataset.id);
      const item = index.get(paper.id);
      row.hidden = (year.value !== 'all' && String(paper.year) !== year.value)
        || (firstAuthor.checked && !item.first)
        || !terms.every(term => item.text.includes(term));
      if (!row.hidden) visible++;
    }
    for (const group of yearGroups) group.section.hidden = !group.rows.some(row => !row.hidden);
    count.textContent = visible === records.length ? visible + ' publications' : visible + ' of ' + records.length + ' publications';
    document.getElementById('empty-state').hidden = visible > 0;
    reset.hidden = !search.value && year.value === 'all' && !firstAuthor.checked && sort.value === 'recent';
  }

  form.hidden = false;
  document.querySelectorAll('.cite-button').forEach(b => { b.hidden = false; });
  search.addEventListener('input', filter);
  year.addEventListener('change', filter);
  firstAuthor.addEventListener('change', filter);
  sort.addEventListener('change', renderOrder);
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('reset', () => {
    requestAnimationFrame(() => { renderOrder(); search.focus(); });
  });
  renderOrder();

  const figureDialog = document.getElementById('figure-dialog');
  document.querySelectorAll('[data-figure]').forEach(link => link.addEventListener('click', event => {
    // Preserve open-in-new-tab gestures and the plain image link without JavaScript.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const source = link.querySelector('img');
    const expanded = document.getElementById('figure-image');
    expanded.src = source.src;
    expanded.alt = source.alt;
    document.getElementById('figure-title').textContent = link.dataset.figure;
    document.getElementById('figure-caption').textContent = link.dataset.caption;
    figureDialog.showModal();
    document.getElementById('close-figure').focus();
  }));
  document.getElementById('close-figure').addEventListener('click', () => figureDialog.close());
  figureDialog.addEventListener('click', event => {
    if (event.target !== figureDialog) return;
    const rect = figureDialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) figureDialog.close();
  });

  const dialog = document.getElementById('citation-dialog');
  const citationText = document.getElementById('citation-text');
  const copyStatus = document.getElementById('copy-status');
  document.getElementById('main').addEventListener('click', e => {
    const button = e.target.closest('.cite-button');
    if (!button) return;
    const p = byId.get(button.dataset.cite);
    const authors = p.authors.replace(/\b([A-Z]) (?=[A-Z])/g, '$1. ');
    citationText.value = authors + ' (' + p.year + '). ' + p.title + '. ' + p.venue.replace(/^\d{4} /, '') + '. ' + p.url;
    copyStatus.textContent = '';
    dialog.showModal();
    document.getElementById('close-citation').focus();
  });
  document.getElementById('close-citation').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => {
    if (e.target === dialog) { const rect = dialog.getBoundingClientRect(); if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dialog.close(); }
  });
  async function copyText(value) {
    if (navigator.clipboard && window.isSecureContext) {
      try { await navigator.clipboard.writeText(value); return true; } catch {}
    }
    const field = document.createElement('textarea');
    field.value = value; field.style.position = 'fixed'; field.style.top = '0'; field.style.left = '-10000px';
    const oldFocus = document.activeElement;
    (dialog.open ? dialog : document.body).appendChild(field);
    field.focus(); field.select();
    let success = false;
    try { success = document.execCommand('copy'); } catch {}
    field.remove(); oldFocus?.focus();
    return success;
  }
  document.getElementById('copy-citation').addEventListener('click', async () => {
    const ok = await copyText(citationText.value);
    copyStatus.textContent = ok ? 'Citation copied.' : 'Select the citation above to copy it.';
    if (!ok) { citationText.focus(); citationText.select(); }
  });
})();
