import { STATUS, STATUS_BY_KIND } from '../core/constants.js';
import { escapeHtml } from '../core/dom.js';
import { state } from '../core/state.js';

export const getProduct = id =>
  state.products.find(p => p.id === id) || { id, name: id || 'Other', color: '#888888' };

export const activeProducts = () => state.products.filter(p => p.active !== false);

export const sellableProducts = () => activeProducts().filter(p => !p.general);

export const generalProduct = () => state.products.find(p => p.general);

export const productColor = p => (/^#[0-9a-f]{6}$/i.test(p.color) ? p.color : '#888888');

export const statusLabel = (p, s) => STATUS_BY_KIND[getProduct(p).kind]?.[s] || STATUS[s] || '';

export const productTag = (id, t) =>
  `<span class="tag" style="--c:${productColor(getProduct(id))}"><i></i>${escapeHtml(t || getProduct(id).name)}</span>`;
