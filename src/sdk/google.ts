import type { PokiApi } from './poki';

export interface GooglePlugin {
  initialize(): Promise<unknown>;
  showRewarded(): Promise<{ rewarded?: boolean }>;
  logEvent?(event: GameEvent): Promise<void>;
  getSettings?(): Promise<{ analyticsEnabled: boolean; privacyRequired: boolean; testAds: boolean }>;
  setAnalytics?(options: { enabled: boolean }): Promise<void>;
  showPrivacyOptions?(): Promise<void>;
}
export class NativeGoogleApi implements PokiApi {
  private pending = false;
  constructor(private plugin: GooglePlugin) {}
  init(): Promise<unknown> { return this.plugin.initialize(); }
  gameLoadingFinished(): void {}
  gameplayStart(): void {}
  gameplayStop(): void {}
  async rewardedBreak(): Promise<boolean> {
    if (this.pending) return false;
    this.pending = true;
    try { return (await this.plugin.showRewarded()).rewarded === true; }
    catch { return false; }
    finally { this.pending = false; }
  }
}
export interface GameEvent { name: string; parameters: Record<string, string | number> }
const events = new Set(['level_start', 'level_end', 'upgrade_purchase', 'reward_result']);
const keys = new Set(['level', 'success', 'coins', 'cargo', 'reason', 'part', 'upgrade_level', 'placement', 'outcome']);
export function safeGameEvent(name: string, parameters: Record<string, unknown>): GameEvent | null {
  if (!events.has(name)) return null;
  if ('level' in parameters && (typeof parameters.level !== 'number' || !Number.isInteger(parameters.level) || parameters.level < 1 || parameters.level > 15)) return null;
  const clean: GameEvent['parameters'] = {};
  for (const [key, value] of Object.entries(parameters)) {
    if (!keys.has(key)) continue;
    if (typeof value === 'number' && Number.isFinite(value)) clean[key] = value;
    if (typeof value === 'string' && /^[a-z_0-9-]{1,40}$/.test(value)) clean[key] = value;
  }
  return { name, parameters: clean };
}
export function gameEvent(plugin: GooglePlugin | undefined, name: string, parameters: Record<string, unknown>): void {
  const event = safeGameEvent(name, parameters);
  if (event) void plugin?.logEvent?.(event).catch(() => {});
}
