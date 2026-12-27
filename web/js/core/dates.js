export const pad = n => String(n).padStart(2, '0');

export const toYmd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

export const today = () => toYmd(new Date());

export const daysFromNow = n => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return toYmd(d);
};

export const formatDate = s => {
  if (!s) return '';
  const d = /^\d{4}-\d\d-\d\d$/.test(s) ? new Date(s + 'T00:00') : new Date(s);
  return isNaN(d) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

// a term runs February to January: 26.27 = Feb 2026 to Jan 2027
export const termOf = s => {
  const y = +s.slice(0, 4);
  const m = +s.slice(5, 7);
  return y ? String(m >= 2 ? y : y - 1) : '';
};

export const termName = t => (t ? `${t.slice(2)}.${pad((+t + 1) % 100)}` : '');
