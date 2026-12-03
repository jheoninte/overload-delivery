import { nativeBuild } from '../platform/runtime';

export interface PokiApi {
  init(): Promise<unknown>;
  getLanguage?(): string;
  gameLoadingFinished(): void;
  gameplayStart(): void;
  gameplayStop(): void;
  rewardedBreak(): Promise<boolean>;
}
declare global { interface Window { PokiSDK?: PokiApi } }
export type RewardOutcome = 'rewarded' | 'practice' | 'denied' | 'unavailable';

/** Missing SDK never impersonates a successful ad. Practice is explicitly dev-only. */
export class PokiBridge {
  state: 'loading' | 'ready' | 'practice' | 'unavailable' = 'loading';
  adPending = false;
  private started = false;
  private desired = false;
  private api: PokiApi | undefined;
  constructor(private getApi: () => PokiApi | undefined, private practice: boolean, private mute: (muted: boolean) => void) {}
  async initialize(): Promise<void> {
    this.api = this.getApi();
    if (!this.api) { this.state = this.practice ? 'practice' : 'unavailable'; return; }
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([this.api.init(), new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new Error('SDK init timeout')), 8000); })]);
      this.api.gameLoadingFinished(); this.state = 'ready'; this.sync();
    } catch { this.state = 'unavailable'; }
    finally { clearTimeout(timeout); }
  }
  setGameplay(active: boolean): void { this.desired = active; this.sync(); }
  private sync(): void {
    const active = this.desired && !this.adPending && this.state === 'ready';
    if (!this.api || this.started === active) return;
    try { if (active) this.api.gameplayStart(); else this.api.gameplayStop(); this.started = active; }
    catch { /* Platform analytics must never crash a physics frame. */ }
  }
  requestRewindReward(): Promise<RewardOutcome> { return this.requestReward(); }
  async requestReward(): Promise<RewardOutcome> {
    if (this.adPending) return 'unavailable';
    if (this.state === 'practice') return 'practice';
    if (this.state !== 'ready' || !this.api) return 'unavailable';
    this.adPending = true; this.mute(true); this.sync();
    try { return await this.api.rewardedBreak() === true ? 'rewarded' : 'denied'; }
    catch { return 'denied'; }
    finally { this.adPending = false; this.mute(false); this.sync(); }
  }
}

/** Opt-in for the Poki build; local/default builds retain zero external requests. */
export async function loadPokiSdk(): Promise<void> {
  if (nativeBuild || window.PokiSDK || import.meta.env.VITE_POKI_SDK !== 'true') return;
  await new Promise<void>((resolve) => {
    const script = document.createElement('script');
    const timeout = window.setTimeout(done, 8000);
    function done() { clearTimeout(timeout); script.onload = script.onerror = null; resolve(); }
    script.src = 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js'; script.onload = done; script.onerror = done;
    document.head.append(script);
  });
}
