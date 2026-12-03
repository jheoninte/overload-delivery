import { number, t } from '../../i18n/locales';

// Shared currency artwork has no SVG IDs, so many prices can appear together.
export const COIN_ICON = '<svg class="coin-icon" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="17" r="13" fill="#b97722" stroke="#74461b" stroke-width="1.5"/><circle cx="16" cy="14.5" r="12.5" fill="#ffd36a" stroke="#fff2b5" stroke-width="2"/><circle cx="16" cy="14.5" r="9" fill="#f4af37" stroke="#d28a27" stroke-width="1.5"/><path d="m16 7 5 7.5-5 7.5-5-7.5Z" fill="#fff0ab"/><path d="m16 7 5 7.5-5 1.5Z" fill="#fff9d6"/><path d="M7 9a11 11 0 0 1 9-5" fill="none" stroke="#fffbe1" stroke-width="2" stroke-linecap="round"/></svg>';

export const BRAKE_ICON = '<svg class="pedal-icon brake-icon" viewBox="0 0 64 64" aria-hidden="true"><path d="M12 12a29 29 0 0 0 0 40M52 12a29 29 0 0 1 0 40"/><circle cx="32" cy="32" r="21"/><path class="pedal-symbol" d="m28 18 1.5 20h5L36 18ZM29 44h6v6h-6Z"/></svg>';

export const GAS_ICON = '<svg class="pedal-icon gas-icon" viewBox="0 0 64 64" aria-hidden="true"><path d="M10 33a22 22 0 0 1 44 0"/><path class="gauge-tick" d="m16 17 4 4M32 11v6m16 0-4 4"/><path class="pedal-symbol" d="m29 28 17-12-10 18Z"/><circle cx="32" cy="32" r="4"/><path d="m15 45 7 6-7 6m14-12 7 6-7 6m14-12 7 6-7 6"/></svg>';

export function renderCoins(element: HTMLElement, value: number, prefix = ''): void {
  element.classList.add('coin-amount');
  element.innerHTML = `${COIN_ICON}<span class="coin-number">${prefix}${number(value)}</span>`;
  element.setAttribute('aria-label', `${prefix}${number(value)} ${t('Coins')}`);
}

export function renderCoinLine(element: HTMLElement, label: string, value: number, prefix = ''): void {
  const caption = document.createElement('span'); caption.textContent = label;
  const amount = document.createElement('span'); renderCoins(amount, value, prefix);
  element.classList.add('coin-line'); element.replaceChildren(caption, amount);
}
