import { FUNCTION_NAMES, POSITIONS } from './constants.js';
import { state } from './state.js';
import { getProduct } from '../products/model.js';

export const positionTitle = m =>
  m.pos === 'mb' && 'lead' in m ? (m.lead ? 'Team leader' : 'Functional') : POSITIONS[m.pos]?.[0] || 'Staff';

export const positionLabel = m =>
  m.pos === 'admin' ? 'Superadmin' : `${positionTitle(m)}, ${FUNCTION_NAMES[m.fn] || ''}`;

export const managesProduct = p =>
  state.level === 4 ||
  state.myFunction === 'Marketing' ||
  (getProduct(p).kind === 'exchange' ? 'OGX' : 'EWA') === state.myFunction;

export const canManage = (pos, f) =>
  state.level === 4 || (state.level === 3 && POSITIONS[pos]?.[1] < 3 && f === state.myFunction);
