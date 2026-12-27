import { $, escapeHtml } from '../core/dom.js';
import { state } from '../core/state.js';
import { productTag } from '../products/model.js';

export const drawProductList = () => {
  $('prods').innerHTML = state.products
    .map(
      p =>
        `<div class="item"><div>${productTag(p.id)}${p.active === false ? ' <span class="mut">Archived</span>' : ''}<div class="mut">${escapeHtml(p.desc)}</div></div><button class="b" data-a="prod" data-id="${escapeHtml(p.id)}">Edit</button></div>`,
    )
    .join('');
};
