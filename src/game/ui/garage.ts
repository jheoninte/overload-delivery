import { nextCost, UPGRADE_KEYS, type UpgradeKey } from '../state/upgrades';
import { ProgressStore, type DeliveryReceipt } from '../state/progress';
import { STAGES } from '../levels/stages';
import type { PokiBridge } from '../../sdk/poki';
import { t, number, translateDocument, type MessageKey } from '../../i18n/locales';

const LABELS: Record<UpgradeKey, MessageKey> = { engine: 'Engine', suspension: 'Suspension', bed: 'Truck bed', tires: 'Tires' };
const DESCRIPTIONS: Record<UpgradeKey, MessageKey> = { engine: 'Climb steeper hills', suspension: 'Smooth out the bumps', bed: 'Make room for more', tires: 'Grip the trail' };
const ICONS = { engine: 'M3 9h4V6h9v3h4v10H7v-3H3ZM9 3h5M11 3v3M20 11h2v6h-2', suspension: 'M7 3h10M12 3v3M8 7l8 3-8 4 8 3M12 18v3M7 21h10', bed: 'M3 10h18v10H3ZM6 10V5M18 10V5M3 14h18M8 14v6M16 14v6', tires: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 3v3M12 18v3M3 12h3M18 12h3' };
export class Garage {
  readonly dialog = document.createElement('dialog');
  private readonly list = document.createElement('div');
  private readonly balance = document.createElement('strong');
  private readonly status = document.createElement('p');
  private readonly receipt = document.createElement('section');
  private readonly next = document.createElement('button');
  private readonly double = document.createElement('button');
  private reward: DeliveryReceipt | null = null;
  private readonly rewardStatus = document.createElement('p');
  private adState: PokiBridge['state'] = 'loading';
  private fullLoad = false;
  private lastPurchased: UpgradeKey | null = null;
  constructor(private store: ProgressStore, private onBuy: () => void, private onClose: () => void, onNext: () => void, onDouble: () => void) {
    this.dialog.id = 'garage'; this.dialog.className = 'garage'; this.dialog.setAttribute('aria-labelledby', 'garage-title');
    this.dialog.innerHTML = '<header class="garage-header"><div><p data-i18n-text="Garage"></p><h2 id="garage-title" data-i18n-text="Upgrade your truck"></h2></div><button class="garage-close" data-i18n-aria-label="Close">×</button></header>';
    const wallet = document.createElement('div'); wallet.className = 'garage-wallet';
    const coins = document.createElement('span'); coins.dataset.i18nText = 'Coins'; wallet.append(coins, this.balance);
    this.receipt.className = 'delivery-receipt'; this.receipt.hidden = true;
    this.list.className = 'upgrade-list'; this.status.className = 'garage-status'; this.status.setAttribute('role', 'status');
    const note = document.createElement('p'); note.className = 'garage-note'; note.dataset.i18nText = 'Upgrades equip immediately and reset your cargo';
    const done = document.createElement('button'); done.className = 'garage-done'; done.dataset.i18nText = 'Back to the dock';
    done.addEventListener('click', () => this.close());
    this.next.className = 'garage-next'; this.next.dataset.i18nText = 'Next stage'; this.next.hidden = true; this.next.addEventListener('click', onNext);
    this.double.id = 'double-reward'; this.double.className = 'double-reward'; this.double.addEventListener('click', onDouble);
    this.rewardStatus.className = 'reward-status'; this.rewardStatus.setAttribute('role', 'status');
    this.dialog.append(wallet, this.receipt, this.next, note, this.list, this.status, done); document.body.append(this.dialog);
    this.dialog.querySelector('button')!.addEventListener('click', () => this.close());
    this.dialog.addEventListener('cancel', (event) => { event.preventDefault(); event.stopPropagation(); this.close(); });
  }
  refreshLanguage(): void { translateDocument(); if (this.dialog.open) this.render(); }
  open(reward?: DeliveryReceipt, hasNext = false): void {
    this.next.hidden = !hasNext; this.reward = reward ?? null; this.rewardStatus.textContent = ''; this.lastPurchased = null;
    this.render(); translateDocument(); this.status.textContent = ''; if (!this.dialog.open) this.dialog.showModal();
  }
  private renderReceipt(): void {
    if (this.reward?.id === this.store.data.lastReceipt?.id) this.reward = this.store.data.lastReceipt;
    const reward = this.reward; this.receipt.hidden = !reward;
    if (!reward) return;
    const title = document.createElement('h3'); title.textContent = `${t('Stage')} ${reward.stage} · ${t('Delivery receipt')}`;
    const details = document.createElement('p'); details.textContent = t('{count} delivered · {mult}× load', { count: reward.delivered, mult: reward.multiplier.toFixed(1) });
    const amount = document.createElement('strong'); amount.textContent = `+${number(reward.coins * (reward.doubled ? 2 : 1))} ${t('Coins')}`;
    const breakdown = document.createElement('p'); breakdown.textContent = `${number(reward.subtotal)} × ${reward.multiplier.toFixed(1)}${reward.replay ? ' × 0.6' : ''}${reward.doubled ? ' × 2' : ''}${reward.replay ? ' · ' + t('Replay reward: 60%') : ''}`;
    const stage = STAGES.find((stage) => stage.id === reward.stage);
    this.fullLoad = reward.delivered === (stage?.cargoPool.length ?? 0) + (reward.stage === 15 ? 1 : 0);
    this.receipt.replaceChildren(title, details, amount, breakdown, this.double, this.rewardStatus); this.updateRewardState(this.adState);
  }
  updateRewardState(state: PokiBridge['state']): void {
    this.adState = state; const reward = this.reward;
    if (!reward) return;
    this.double.hidden = state === 'unavailable' || state === 'loading';
    this.double.disabled = reward.doubled || (state !== 'ready' && state !== 'practice');
    this.double.textContent = t(reward.doubled ? 'Double reward claimed' : state === 'practice' ? 'Double practice · no ad' : 'Watch ad · double coins');
    this.double.classList.toggle('reward-highlight', this.fullLoad && !reward.doubled && (state === 'ready' || state === 'practice'));
  }
  rewardMessage(message: string): void { this.rewardStatus.textContent = message; }
  close(): void { this.dialog.close(); this.onClose(); }
  render(): void {
    this.balance.textContent = number(this.store.data.coins); this.renderReceipt();
    this.list.replaceChildren(...UPGRADE_KEYS.map((key) => {
      const level = this.store.data.levels[key], cost = nextCost(level);
      const row = document.createElement('section'); row.className = `upgrade-row upgrade-${key}`;
      const icon = document.createElement('div'); icon.className = 'upgrade-icon'; icon.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[key]}"/></svg>`;
      const title = document.createElement('h3'); title.textContent = t(LABELS[key]);
      const badge = document.createElement('span'); badge.className = 'level-badge'; badge.textContent = t('Level {level}', { level }); title.append(badge);
      const desc = document.createElement('p'); desc.className = 'upgrade-description'; desc.textContent = t(DESCRIPTIONS[key]);
      const meter = document.createElement('div'); meter.className = 'upgrade-meter'; meter.setAttribute('aria-hidden', 'true');
      for (let i = 1; i <= 10; i++) { const mark = document.createElement('i'); mark.className = i <= level ? 'filled' : ''; meter.append(mark); }
      const look = document.createElement('p'); look.className = 'upgrade-look';
      look.textContent = level === 10 ? t('Full upgrade equipped') : t('New look at level {level}', { level: level < 4 ? 4 : level < 7 ? 7 : 10 });
      const button = document.createElement('button'); button.dataset.upgrade = key;
      button.disabled = cost === null || cost > this.store.data.coins;
      button.textContent = cost === null ? t('Max level') : t('Buy · {coins}', { coins: number(cost) });
      const afford = document.createElement('span'); afford.className = 'upgrade-shortfall';
      afford.textContent = this.lastPurchased === key ? t('Equipped! Reload your cargo.') : cost !== null && cost > this.store.data.coins ? t('{coins} more coins needed', { coins: number(cost - this.store.data.coins) }) : cost === null ? t('Max level') : t('Ready to equip');
      button.addEventListener('click', () => {
        const result = this.store.purchase(key); this.lastPurchased = result === 'bought' ? key : null;
        if (result === 'bought') this.onBuy();
        this.render(); this.status.textContent = t(result === 'bought' ? 'Equipped! Reload your cargo.' : 'Check your coins and upgrade level');
        (this.list.querySelector<HTMLButtonElement>(`button[data-upgrade="${key}"]:not(:disabled)`) ?? this.dialog.querySelector<HTMLButtonElement>('.garage-close'))?.focus();
      });
      row.append(icon, title, desc, meter, look, button, afford); return row;
    }));
    this.dialog.dataset.saved = String(this.store.persistent);
  }
}
