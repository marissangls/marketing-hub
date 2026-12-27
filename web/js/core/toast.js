import { $ } from './dom.js';

export let toastTimer;

export function toast(t, undo) {
  const x = $('toast');
  x.textContent = t;
  if (undo) {
    const b = document.createElement('button');
    b.textContent = 'Undo';
    b.onclick = () => {
      x.hidden = true;
      undo();
    };
    x.append(b);
  }
  x.hidden = false;
  try {
    x.hidePopover();
  } catch {}
  try {
    x.showPopover();
  } catch {}
  clearTimeout(toastTimer);
  toastTimer = setTimeout(
    () => {
      x.hidden = true;
    },
    undo ? 8000 : 5000,
  );
}
