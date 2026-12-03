import type { FailureReason } from '../physics/sandbox';
import type { PokiBridge } from '../../sdk/poki';
import { t, number } from '../../i18n/locales';
import { nativeBuild } from '../../platform/runtime';
import { renderCoinLine } from './icons';
export class FailureDialog {
  readonly dialog = document.createElement('dialog');
  readonly rewind = document.createElement('button');
  readonly retry = document.createElement('button');
  private reason: FailureReason = 'cargo_lost';
  private readonly title = document.createElement('h2');
  private readonly description = document.createElement('p');
  private readonly status = document.createElement('p');
  constructor(onRewind: () => void, onRetry: () => void) {
    this.dialog.id = 'failure'; this.dialog.className = 'failure-dialog';
    this.title.id = 'failure-title'; this.dialog.setAttribute('aria-labelledby', this.title.id);
    this.description.id = 'failure-description'; this.dialog.setAttribute('aria-describedby', this.description.id);
    this.status.className = 'failure-status'; this.status.setAttribute('role', 'status');
    this.rewind.id = 'rewind'; this.rewind.className = 'rewind-button'; this.rewind.addEventListener('click', onRewind);
    this.retry.id = 'failure-retry'; this.retry.className = 'retry-button'; this.retry.addEventListener('click', onRetry);
    this.dialog.append(this.title, this.description, this.rewind, this.retry, this.status); document.body.append(this.dialog);
    this.dialog.addEventListener('cancel', (event) => { event.preventDefault(); this.retry.focus(); });
  }
  refreshLanguage(): void { this.title.textContent = t(this.reason === 'overturned' ? 'Truck overturned' : this.reason === 'pit' ? 'Off the road' : 'Cargo lost'); }
  open(reason: FailureReason): void { this.reason = reason; this.refreshLanguage(); this.status.textContent = ''; if (!this.dialog.open) this.dialog.showModal(); }
  update(sdk: PokiBridge, seconds: number, hasHistory: boolean, consolation = 0): void {
    this.description.textContent = hasHistory ? t('Go back up to {seconds}s and try again', { seconds: Math.min(5, seconds).toFixed(1) }) : t('Not enough driving history yet');
    this.rewind.hidden = sdk.state === 'unavailable';
    this.rewind.textContent = sdk.adPending ? t('Waiting for the ad…') : sdk.state === 'practice' ? t('Rewind practice · no ad') : t('Watch ad · rewind {seconds}s', { seconds: Math.min(5, seconds).toFixed(1) });
    this.rewind.disabled = !hasHistory || sdk.adPending || (sdk.state !== 'ready' && sdk.state !== 'practice');
    this.retry.disabled = sdk.adPending;
    this.retry.textContent = consolation > 0 ? t('Retry · +{coins} coins', { coins: number(consolation) }) : t('Reload cargo');
    if (nativeBuild && consolation > 0) {
      renderCoinLine(this.retry, t('Reload cargo'), consolation, '+');
      this.retry.setAttribute('aria-label', t('Retry · +{coins} coins', { coins: number(consolation) }));
    } else this.retry.removeAttribute('aria-label');
    if (sdk.state === 'unavailable') this.status.textContent = '';
  }
  message(value: string): void { this.status.textContent = value; }
  close(): void { this.dialog.close(); }
}
