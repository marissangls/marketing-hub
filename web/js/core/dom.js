export const $ = i => document.getElementById(i);

export const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

export const optionsHtml = (a, v) =>
  a
    .map(
      ([k, t]) => `<option value="${escapeHtml(k)}"${k === v ? ' selected' : ''}>${escapeHtml(t)}</option>`,
    )
    .join('');

export const fillSelect = (id, a, v) => {
  const e = $(id);
  const k = v ?? e.value;
  const h = optionsHtml(a, k);
  if (e._h !== h) {
    e._h = h;
    e.innerHTML = h;
    if ([...e.options].some(o => o.value === k)) e.value = k;
  }
};

// only fields the person really touched are saved
export const isEdited = i => {
  const e = $(i);
  return !e
    ? false
    : e.type === 'checkbox'
      ? e.checked !== e.defaultChecked
      : e.tagName === 'SELECT'
        ? e.selectedIndex !==
          Math.max(
            0,
            [...e.options].findIndex(o => o.defaultSelected),
          )
        : e.value !== e.defaultValue;
};

export const readField = e => (e.type === 'checkbox' ? e.checked : e.value);

export const writeField = (e, v) => {
  if (e.type === 'checkbox') e.checked = v;
  else e.value = v;
};

export const readDialogFields = () =>
  Object.fromEntries(
    [...$('dbody').querySelectorAll('input[id],select[id],textarea[id]')]
      .filter(e => e.type !== 'file')
      .map(e => [e.id, readField(e)]),
  );

export const textAreaHtml = (i, t, v, r = 7, q = '') =>
  `<label class="f">${t}<textarea id="${i}" rows="${r}" maxlength="3000"${q}>${escapeHtml(v)}</textarea></label>`;
