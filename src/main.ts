import './style.css';
import './ios.css';
import { t, number, getLanguage, initializeLanguage, setLanguage, applySdkLanguage, translateDocument, LANGUAGES, LANGUAGE_NAMES, stageName, type Language } from './i18n/locales';
initializeLanguage();
const debugUI = import.meta.env.DEV && new URLSearchParams(location.search).get('debug') === '1';
document.body.classList.toggle('debug-ui', debugUI);
import { Sandbox, DEFAULT_TUNING, type Tuning } from './game/physics/sandbox';
import { Renderer, PALETTE } from './game/render/renderer';
import { FixedClock } from './game/clock';
import { STAGES, stageDistance } from './game/levels/stages';
import { ProgressStore, type DeliveryReceipt } from './game/state/progress';
import { calculateDeliveryPayout, calculateFailConsolation } from './game/state/economy';
import { Garage } from './game/ui/garage';
import { FailureDialog } from './game/ui/failure';
import { SoundEngine } from './game/audio/sfx';
import { GameAudio } from './game/audio/gameAudio';
import { PokiBridge, loadPokiSdk } from './sdk/poki';
import { nativeApp, nativeBuild } from './platform/runtime';
import { installLifecycle } from './platform/lifecycle';
import { App } from '@capacitor/app';
import { registerPlugin } from '@capacitor/core';
import { NativeGoogleApi, gameEvent, type GooglePlugin } from './sdk/google';
import { BRAKE_ICON, COIN_ICON, GAS_ICON, renderCoinLine } from './game/ui/icons';

document.body.classList.toggle('ios-app', nativeBuild);

function element<T extends HTMLElement>(id: string): T {
  const target = document.getElementById(id);
  if (!target) throw new Error(`필수 UI 요소 누락: ${id}`);
  return target as T;
}

const canvas = element<HTMLCanvasElement>('game');
let browserStorage: Storage | undefined;
try { browserStorage = localStorage; } catch { /* Storage may be unavailable in an embedded game. */ }
const progress = new ProgressStore(browserStorage);
const game = new Sandbox(STAGES[0]!, progress.data.levels);
let run = progress.begin(game.stage.id), settled = false;
let failedRun = -1;
const renderer = new Renderer(canvas);
const sound = new SoundEngine();
const gameAudio = new GameAudio(sound);
try { sound.setUserMuted(localStorage.getItem('overload-delivery.sound.v1') === 'muted'); } catch { /* Preference is session-only when storage is denied. */ }
const google = nativeApp ? registerPlugin<GooglePlugin>('GameServices') : undefined;
const nativeGoogle = google ? new NativeGoogleApi(google) : undefined;
const track = (name: string, parameters: Record<string, unknown>) => gameEvent(google, name, parameters);
const sdk = new PokiBridge(() => nativeBuild ? nativeGoogle : window.PokiSDK, !nativeBuild && debugUI && import.meta.env.VITE_POKI_SDK !== 'true', (muted) => sound.setMuted(muted));
const clock = new FixedClock();
const keys = new Set<string>();
const pedals = new Map<number, number>();
const go = element<HTMLButtonElement>('go');
const pauseButton = element<HTMLButtonElement>('pause');
const pausedOverlay = element('paused');
const gas = element<HTMLButtonElement>('gas');
const reverse = element<HTMLButtonElement>('reverse');
const rotateButton = element<HTMLButtonElement>('rotate');
// Preserve press-and-hold controls on browsers that also emit native menus.
for (const type of ['contextmenu', 'selectstart', 'dblclick'] as const) {
  document.addEventListener(type, (event) => {
    if (event.target instanceof Element && event.target.closest('button')) event.preventDefault();
  });
}
const stageSelect = element<HTMLSelectElement>('stage-select');
const garageButton = element<HTMLButtonElement>('garage-open');
const soundButton = element<HTMLButtonElement>('sound-toggle');
if (nativeBuild) {
  garageButton.querySelector('svg')!.outerHTML = COIN_ICON;
  gas.querySelector('svg')!.outerHTML = GAS_ICON;
  reverse.querySelector('svg')!.outerHTML = BRAKE_ICON;
}
for (const type of ['pointerdown', 'keydown'] as const) window.addEventListener(type, (event) => {
  if (event.isTrusted && !sdk.adPending) void sound.unlock();
}, { capture: true });
soundButton.addEventListener('click', () => {
  sound.setUserMuted(sound.enabled);
  try { localStorage.setItem('overload-delivery.sound.v1', sound.enabled ? 'on' : 'muted'); } catch { /* Session preference still works. */ }
  if (sound.enabled) void sound.unlock(); updateUI();
});
function translateUI(): void {
  translateDocument();
  const selected = stageSelect.value || String(game.stage.id);
  stageSelect.replaceChildren(...STAGES.map((stage) => new Option(`${String(stage.id).padStart(2, '0')} · ${stageName(stage.id)}`, String(stage.id))));
  stageSelect.value = selected;
  element<HTMLSelectElement>('language').value = getLanguage();
}
const languageSelect = element<HTMLSelectElement>('language');
for (const language of LANGUAGES) languageSelect.add(new Option(LANGUAGE_NAMES[language], language));
languageSelect.addEventListener('change', () => setLanguage(languageSelect.value as Language));
element('tuning-panel').hidden = !debugUI;
element<HTMLDetailsElement>('tuning-panel').open = debugUI;
function rebuildCargoSlots(): void { element('cargo-slots').replaceChildren(...game.cargo.map(() => document.createElement('i'))); }
rebuildCargoSlots();
if (matchMedia('(max-width: 700px), (pointer: coarse)').matches) {
  element<HTMLDetailsElement>('tuning-panel').open = false;
}
let paused = false;
let foreground = !nativeApp && !document.hidden;
let frameRequest: number | undefined;
let pointer: number | null = null;
let lastFrame = performance.now();
let lastUI = 0;
let fps = 60;
let physicsMs = 0;
let consolationNotice: number | null = null;
let dragOffset = { x: 0, y: 0 };
let touchDrag = false;

function releaseCargo(cancel = true): void {
  const captured = pointer;
  pointer = null;
  game.release(cancel);
  if (captured !== null && canvas.hasPointerCapture(captured)) canvas.releasePointerCapture(captured);
  dragOffset = { x: 0, y: 0 };
  canvas.classList.remove('dragging');
}

function clearInput(): void {
  keys.clear();
  pedals.clear();
  gas.classList.remove('pressed');
  reverse.classList.remove('pressed');
  releaseCargo();
}

function setPaused(value: boolean): void {
  value = value || !foreground;
  paused = value;
  clearInput();
  clock.reset();
  lastFrame = performance.now();
  pausedOverlay.hidden = !value || game.mode === 'failed';
  if (value) { sdk.setGameplay(false); sound.silenceGameplay(); }
  pauseButton.setAttribute('aria-pressed', String(value));
  pauseButton.setAttribute('aria-label', t(value ? 'Continue' : 'Pause'));
  pauseButton.title = t(value ? 'Continue' : 'Pause');
  element('pause-icon').innerHTML = value ? '<path d="m9 5 10 7-10 7Z"/>' : '<path d="M9 5v14M15 5v14"/>';
  go.disabled = value || (game.mode === 'loading' ? game.loadedCargo().length === 0 : !game.arrived || game.stage.id === 15);
  gas.disabled = reverse.disabled = value || (game.mode !== 'driving' && game.mode !== 'recovery') || game.arrived;
  if (value) element<HTMLButtonElement>('resume').focus({ preventScroll: true });
  else canvas.focus({ preventScroll: true });
}

function tuneUI(): void {
  for (const key of ['frequency', 'damping', 'friction'] as const) {
    const input = element<HTMLInputElement>(key);
    const value = game.tuning[key];
    input.value = String(value);
    input.style.setProperty('--fill', `${(value - Number(input.min)) / (Number(input.max) - Number(input.min)) * 100}%`);
    element<HTMLOutputElement>(`${key}-value`).value = key === 'frequency' ? `${value.toFixed(1)} Hz` : value.toFixed(2);
    input.setAttribute('aria-valuetext', key === 'frequency' ? `${value.toFixed(1)} 헤르츠` : value.toFixed(2));
  }
}

for (const key of ['frequency', 'damping', 'friction'] as const) {
  element<HTMLInputElement>(key).addEventListener('input', (event) => {
    const input = event.currentTarget as HTMLInputElement;
    game.applyTuning({ [key]: input.valueAsNumber } as Partial<Tuning>);
    tuneUI();
  });
}
element('defaults').addEventListener('click', () => {
  game.applyTuning({ ...DEFAULT_TUNING, frequency: game.truck.stats.suspension.hz, damping: game.truck.stats.suspension.damping }); tuneUI();
});
element<HTMLInputElement>('wireframe').addEventListener('change', (event) => {
  renderer.debug = (event.currentTarget as HTMLInputElement).checked;
});

let resumeAfterGarage = false, nextAfterGarage = 0;
const garage = new Garage(progress, (part) => {
  if (part) track('upgrade_purchase', { part, upgrade_level: progress.data.levels[part], coins: progress.data.coins });
  clearInput(); game.installUpgrades(progress.data.levels); run = progress.begin(game.stage.id); settled = false;
  consolationNotice = null;
  renderer.camera.reset(); renderer.invalidate(); tuneUI(); updateUI();
}, () => { setPaused(resumeAfterGarage); garageButton.focus({ preventScroll: true }); }, () => {
  const next = nextAfterGarage; garage.close(); if (next) loadStage(next);
}, () => { void requestDoubleReward(); });
function openGarage(reward?: DeliveryReceipt): void {
  resumeAfterGarage = paused;
  nextAfterGarage = game.arrived && game.stage.id < 15 ? game.stage.id + 1 : 0;
  setPaused(true); pausedOverlay.hidden = true;
  garage.updateRewardState(sdk.state); garage.open(reward ?? progress.data.lastReceipt ?? undefined, nextAfterGarage > 0);
}
garageButton.addEventListener('click', () => { if (game.mode === 'loading' || game.arrived) openGarage(); });

let rewindRequest = false, rewardRequest = false;
const failure = new FailureDialog(() => { void requestRewind(); }, () => {
  if (sdk.adPending || rewindRequest || rewardRequest) return;
  failure.close(); element<HTMLButtonElement>('restart').click();
});
async function requestDoubleReward(): Promise<void> {
  const receipt = progress.data.lastReceipt;
  if (rewardRequest || rewindRequest || sdk.adPending || !receipt || receipt.doubled) return;
  rewardRequest = true;
  const next = nextAfterGarage, resume = resumeAfterGarage;
  garage.dialog.close(); clearInput(); sound.silenceGameplay(); sdk.setGameplay(false);
  updateUI();
  await sound.unlock();
  const pending = sdk.requestReward(); updateUI(); const outcome = await pending;
  track('reward_result', { placement: 'double', outcome });
  const credited = outcome === 'rewarded' || outcome === 'practice' ? progress.claimDouble(receipt.id, outcome) : null;
  rewardRequest = false; clock.reset(); lastFrame = performance.now();
  garage.updateRewardState(sdk.state); garage.open(progress.data.lastReceipt ?? undefined, next > 0 && game.arrived);
  nextAfterGarage = next; resumeAfterGarage = resume; pausedOverlay.hidden = true;
  garage.rewardMessage(credited ? `${credited.doubleSource === 'practice' ? t('Free local practice') + ' · ' : ''}${t('+{coins} coins received', { coins: number(credited.coins) })}` : t('Reward not confirmed. Try again.'));
  if (credited) sound.playComboChime(Math.min(7, credited.delivered));
  updateUI();
}
async function requestRewind(): Promise<void> {
  if (rewindRequest || game.mode !== 'failed' || !game.history.hasHistory()) return;
  rewindRequest = true;
  const world = game.world;
  clearInput(); sdk.setGameplay(false);
  // Release the native top layer and focus trap before the SDK owns ad input.
  failure.close();
  await sound.unlock();
  const pending = sdk.requestRewindReward(); updateUI();
  const outcome = await pending;
  track('reward_result', { placement: 'rewind', outcome });
  rewindRequest = false;
  if (world !== game.world || game.mode !== 'failed') return;
  clearInput(); clock.reset(); lastFrame = performance.now();
  if ((outcome === 'rewarded' || outcome === 'practice') && game.beginRewind()) {
    failure.close(); renderer.effects.clearForRestore(game); renderer.invalidate();
    sound.silenceGameplay();
    setPaused(document.hidden); if (!paused && !renderer.effects.reducedMotion.matches) sound.playRewindWhoosh();
  } else {
    failure.open(game.failureReason!);
    failure.message(t(outcome === 'unavailable' ? 'Ads unavailable. You can reload and retry.' : 'Reward not confirmed. Try again.'));
  }
  updateUI();
}

function updateUI(): void {
  const loading = game.mode === 'loading';
  soundButton.setAttribute('aria-pressed', String(sound.enabled));
  soundButton.title = t(sound.enabled ? 'Sound off' : 'Sound on');
  soundButton.setAttribute('aria-label', soundButton.title);
  element('sound-label').textContent = t('Sound');
  pauseButton.title = t(paused ? 'Continue' : 'Pause');
  pauseButton.setAttribute('aria-label', pauseButton.title);
  element('sound-waves').setAttribute('d', sound.enabled ? 'M16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14' : 'm16 9 5 6m0-6-5 6');
  const blocked = game.mode === 'failed' || game.mode === 'rewinding' || rewardRequest;
  document.body.dataset.mode = game.mode;
  document.body.classList.toggle('later-stage', game.stage.id > 3);
  const loaded = game.loadedCargo().length;
  element('coins').textContent = number(progress.data.coins);
  if (nativeBuild) garageButton.setAttribute('aria-label', `${t('Garage')} · ${number(progress.data.coins)} ${t('Coins')}`);
  element('save-status').textContent = progress.persistent ? '' : t('Save unavailable · this session only');
  garageButton.disabled = !loading && !game.arrived;
  if (garage.dialog.open) garage.updateRewardState(sdk.state);
  pauseButton.disabled = game.mode === 'failed' || game.mode === 'rewinding' || sdk.adPending || rewardRequest;
  stageSelect.disabled = blocked || sdk.adPending;
  element<HTMLButtonElement>('restart').disabled = sdk.adPending || rewindRequest || rewardRequest || game.mode === 'rewinding';
  element('rewind-overlay').hidden = game.mode !== 'rewinding' && game.mode !== 'recovery' && !rewindRequest && !rewardRequest;
  element('rewind-caption').textContent = rewindRequest || rewardRequest ? t(sdk.state === 'practice' ? 'Free local practice' : 'Waiting for the ad…') : t(game.mode === 'recovery' ? 'Ready? Press a pedal' : 'Rewinding…');
  document.body.classList.toggle('rewinding', game.mode === 'rewinding');
  if (game.mode === 'failed') failure.update(sdk, game.snapshot().rewind.seconds, game.history.hasHistory(), calculateFailConsolation(game.stage.baseReward * (progress.data.active?.replay ? .6 : 1), game.maxProgress));
  const speed = game.truck.chassis.getLinearVelocity().x;
  const distance = Math.max(0, Math.round(game.truck.chassis.getPosition().x - 5));
  const broken = game.cargo.filter((cargo) => cargo.broken).length;
  const fallen = game.truck.chassis.getPosition().y < game.terrain.heightAt(game.truck.chassis.getPosition().x) - 2;
  stageSelect.value = String(game.stage.id);
  element('stage-info').textContent = `${Math.min(distance, stageDistance(game.stage))} / ${stageDistance(game.stage)} m${broken ? ' · ' + t('Broken: {count}', { count: broken }) : ''}${game.inMud ? ' · ' + t('Mud') : ''}`;
  element('delivery-progress').style.setProperty('--progress', `${Math.min(100, distance / stageDistance(game.stage) * 100)}%`);
  element('speed').textContent = String(Math.round(Math.abs(speed) * 3.6));
  element('cargo-count').textContent = `${loaded} / ${game.cargo.length}`;
  element('cargo-slots').querySelectorAll('i').forEach((slot, index) => slot.classList.toggle('loaded', index < loaded));
  element('distance').textContent = `${distance} m`;
  go.disabled = paused || blocked || game.mode === 'recovery' || (loading ? loaded === 0 : !game.arrived || game.stage.id === 15);
  go.hidden = !loading && !game.arrived;
  element('go-text').textContent = t(game.arrived ? (game.stage.id === 15 ? 'All deliveries complete!' : 'Next stage') : loading ? (loaded ? 'Drive' : 'Load a parcel') : 'Delivering');
  element('help-title').textContent = game.arrived ? t('Delivery complete!') : fallen ? t('Off the road') : loading ? consolationNotice !== null ? t('Consolation: {coins} coins', { coins: number(consolationNotice) }) : t('Load your truck') : t('Easy on the hills');
  const estimate = calculateDeliveryPayout(game.stage.baseReward, game.loadedCargo().map((cargo) => cargo.golden ? 'vip' : cargo.type), progress.data.active?.replay === true);
  element('help-text').textContent = loading
    ? game.packer.dragging ? t(game.packer.dragging.isValidDrop ? 'Release to load' : 'Find a clear space in the truck') : loaded ? t('{mult}× load · {coins} coins on arrival', { mult: estimate.stackMult.toFixed(1), coins: number(estimate.total) }) : t('Drag a parcel onto the truck')
    : t(game.arrived ? 'Visit the garage or try the next stage' : 'Keep your cargo aboard');
  if (nativeBuild && loading) {
    if (consolationNotice !== null) renderCoinLine(element('help-title'), t('Consolation'), consolationNotice, '+');
    if (!game.packer.dragging && loaded) renderCoinLine(element('help-text'), `${t('On arrival')} · ${estimate.stackMult.toFixed(1)}×`, estimate.total);
  }
  gas.disabled = reverse.disabled = (game.mode !== 'driving' && game.mode !== 'recovery') || paused || game.arrived || sdk.adPending;
  rotateButton.disabled = !game.grabbed || paused;
  rotateButton.hidden = !game.grabbed;
  document.body.classList.toggle('packing', !!game.grabbed);
  element('fps').textContent = `${Math.round(fps)} fps`;
  element('step-time').textContent = `${physicsMs.toFixed(1)} ms`;
}

go.addEventListener('click', () => {
  if (!paused && game.arrived && game.stage.id < 15) { loadStage(game.stage.id + 1); return; }
  if (paused || !game.startDriving()) return;
  consolationNotice = null;
  track('level_start', { level: game.stage.id, cargo: game.loadedCargo().length });
  clearInput();
  canvas.focus({ preventScroll: true });
  updateUI();
});
function loadStage(id: number): void {
  if (sdk.adPending || rewindRequest || rewardRequest) return;
  const stage = STAGES.find((item) => item.id === id);
  if (!stage) return;
  const preserveStageFocus = document.activeElement === stageSelect;
  clearInput(); game.reset(stage); renderer.camera.reset(); setPaused(false);
  failure.close(); sound.silenceGameplay();
  run = progress.begin(stage.id); settled = false;
  consolationNotice = null;
  rebuildCargoSlots();
  renderer.invalidate(); updateUI();
  if (preserveStageFocus) stageSelect.focus({ preventScroll: true });
}
stageSelect.addEventListener('change', () => loadStage(Number(stageSelect.value)));
element('restart').addEventListener('click', () => {
  if (sdk.adPending || rewindRequest || rewardRequest) return;
  consolationNotice = game.mode === 'failed' ? progress.settleFailure(run, game.stage.id, game.stage.baseReward, game.maxProgress) : null;
  failure.close(); sound.silenceGameplay();
  clearInput();
  game.reset();
  run = progress.begin(game.stage.id); settled = false;
  renderer.camera.reset();
  setPaused(false);
  updateUI();
});
pauseButton.addEventListener('click', () => setPaused(!paused));
element('settings').addEventListener('click', () => setPaused(true));
element('paused').firstElementChild!.append(element('restart'));
if (nativeBuild) {
  element('restart').insertAdjacentHTML('afterend', '<nav class="app-links"><a id="app-privacy" href="https://www.comino.app/girl-privacy" target="_blank" rel="noopener noreferrer" data-i18n-text="Privacy policy">Privacy policy</a><a href="mailto:cs@comino.app" data-i18n-text="Contact support">Contact support</a></nav>');
}
if (nativeBuild) {
  element('restart').insertAdjacentHTML('afterend', '<section class="google-settings"><label class="analytics-choice"><input id="analytics-choice" type="checkbox" disabled><span data-i18n-text="Share usage analytics">Share usage analytics</span></label><small data-i18n-text="Optional gameplay statistics. You can turn this off anytime.">Optional gameplay statistics. You can turn this off anytime.</small><button id="ad-privacy" type="button" hidden data-i18n-text="Ad privacy choices">Ad privacy choices</button><p id="google-status" role="status"></p></section>');
  const choice = element<HTMLInputElement>('analytics-choice');
  const privacy = element<HTMLButtonElement>('ad-privacy');
  const status = element('google-status');
  const refresh = async () => {
    if (!google?.getSettings) return;
    try {
      const state = await google.getSettings();
      choice.checked = state.analyticsEnabled; choice.disabled = false;
      privacy.hidden = !state.privacyRequired;
      status.textContent = state.testAds ? t('Test ads enabled') : '';
    } catch { choice.disabled = true; }
  };
  choice.addEventListener('change', async () => {
    choice.disabled = true;
    try { await google?.setAnalytics?.({ enabled: choice.checked }); }
    catch { status.textContent = t('Please try again'); }
    await refresh();
  });
  privacy.addEventListener('click', async () => {
    privacy.disabled = true;
    try { await google?.showPrivacyOptions?.(); }
    catch { status.textContent = t('Please try again'); }
    finally { privacy.disabled = false; await refresh(); }
  });
  element('settings').addEventListener('click', () => { void refresh(); });
  window.addEventListener('languagechange', () => { void refresh(); });
  void refresh();
}
element('resume').addEventListener('click', () => setPaused(false));
rotateButton.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  // Secondary touches do not consistently synthesize click events on mobile.
  if (event.pointerType === 'touch' && !paused) game.rotateGrabbed();
});
rotateButton.addEventListener('click', (event) => {
  if (!(event instanceof PointerEvent) || event.pointerType !== 'touch') game.rotateGrabbed();
});

function eventPoint(event: PointerEvent) {
  const rect = canvas.getBoundingClientRect();
  return renderer.camera.toWorld(event.clientX - rect.left, event.clientY - rect.top);
}
canvas.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || paused || pointer !== null) return;
  event.preventDefault();
  canvas.focus({ preventScroll: true });
  const bounds = canvas.getBoundingClientRect();
  const picked = renderer.pickCargo(game, event.clientX - bounds.left, event.clientY - bounds.top, event.pointerType === 'touch');
  if (!picked || !game.grab(picked)) return;
  const target = eventPoint(event);
  touchDrag = event.pointerType === 'touch';
  const center = game.grabbed!.body.getPosition();
  dragOffset = { x: center.x - target.x, y: center.y - target.y };
  game.drag({ x: target.x + dragOffset.x, y: target.y + dragOffset.y + (touchDrag ? .9 : 0) });
  pointer = event.pointerId;
  canvas.setPointerCapture(pointer);
  canvas.classList.add('dragging');
  updateUI();
});
canvas.addEventListener('pointermove', (event) => {
  if (event.pointerId === pointer) {
    event.preventDefault();
    const target = eventPoint(event);
    game.drag({ x: target.x + dragOffset.x, y: target.y + dragOffset.y + (touchDrag ? .9 : 0) });
  }
});
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
  canvas.addEventListener(name, (event) => {
    if (event.pointerId === pointer) {
      if (name === 'pointerup') {
        const target = eventPoint(event);
        game.drag({ x: target.x + dragOffset.x, y: target.y + dragOffset.y + (touchDrag ? .9 : 0) });
      }
      releaseCargo(name !== 'pointerup'); updateUI();
    }
  });
}
canvas.addEventListener('contextmenu', (event) => { event.preventDefault(); if (!paused) game.rotateGrabbed(); });

const gameKeys = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Escape', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyR']);
window.addEventListener('keydown', (event) => {
  if (garage.dialog.open || failure.dialog.open || sdk.adPending || rewindRequest || rewardRequest || game.mode === 'rewinding') return;
  if (!gameKeys.has(event.code)) return;
  if (event.code === 'Escape') {
    event.preventDefault();
    if (!event.repeat) setPaused(!paused);
    return;
  }
  const target = event.target;
  // Range inputs keep native keyboard behavior; tuning must never accelerate the truck.
  if (target instanceof HTMLElement && target.closest('input, button, summary, select, textarea')) return;
  event.preventDefault();
  if (event.code === 'Space') {
    if (!event.repeat) { if (game.grabbed && !paused) game.rotateGrabbed(); else setPaused(!paused); }
    return;
  }
  if (paused) return;
  if (game.mode === 'recovery' && ['KeyD', 'KeyA', 'ArrowRight', 'ArrowLeft'].includes(event.code)) game.resumeRecovery();
  if (event.code === 'KeyR' && !event.repeat) game.rotateGrabbed();
  keys.add(event.code);
});
window.addEventListener('keyup', (event) => { keys.delete(event.code); });
window.addEventListener('blur', clearInput);

for (const [button, direction] of [[gas, 1], [reverse, -1]] as const) {
  button.addEventListener('pointerdown', (event) => {
    if (paused || (game.mode !== 'driving' && game.mode !== 'recovery') || sdk.adPending) return;
    game.resumeRecovery();
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    pedals.set(event.pointerId, direction);
    button.classList.add('pressed');
  });
  const release = (event: PointerEvent) => {
    pedals.delete(event.pointerId);
    if (![...pedals.values()].includes(direction)) button.classList.remove('pressed');
  };
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
}

function input() {
  const held = (...codes: string[]) => Number(codes.some((code) => keys.has(code)));
  return {
    throttle: Math.max(-1, Math.min(1, held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft') + [...pedals.values()].reduce((a, b) => a + b, 0))),
    tilt: held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown'),
  };
}

function resize(): void { renderer.resize(); }
window.addEventListener('resize', resize);
canvas.addEventListener('webglcontextlost', () => setPaused(true));
canvas.addEventListener('webglcontextrestored', resize);
resize();
tuneUI();
updateUI();
window.addEventListener('languagechange', () => { translateUI(); garage.refreshLanguage(); failure.refreshLanguage(); updateUI(); });
translateUI(); updateUI();
void loadPokiSdk().then(() => sdk.initialize()).then(() => {
  try { if (!nativeBuild) applySdkLanguage(window.PokiSDK?.getLanguage?.()); } catch { /* Optional platform language. */ }
});

function frame(now: number): void {
  frameRequest = undefined;
  if (!renderer.supported || !foreground) return;
  const elapsed = Math.max(0, (now - lastFrame) / 1000);
  lastFrame = now;
  if (elapsed > 0) fps += (Math.min(240, 1 / elapsed) - fps) * 0.05;
  const physicsStart = performance.now();
  sdk.setGameplay(!paused && !document.hidden && !rewardRequest && game.mode === 'driving' && !game.arrived);
  const wasRewinding = game.mode === 'rewinding';
  if (!paused && game.mode === 'rewinding') game.advanceRewind(renderer.effects.reducedMotion.matches ? .8 : Math.min(elapsed, .2));
  else if (!paused && game.mode === 'recovery') game.advanceRecovery(Math.min(elapsed, .2));
  if (wasRewinding && game.mode === 'recovery') { clearInput(); clock.reset(); sound.stopEffects(); }
  sdk.setGameplay(!paused && !document.hidden && !rewardRequest && game.mode === 'driving' && !game.arrived);
  const canStep = !paused && !sdk.adPending && !rewardRequest && (game.mode === 'loading' || game.mode === 'driving');
  gameAudio.bind(game);
  const alpha = canStep ? clock.advance(elapsed, () => game.step(input())) : 1;
  gameAudio.update(game, paused || sdk.adPending, input().throttle);
  if (game.mode === 'failed' && failedRun !== run) {
    failedRun = run; track('level_end', { level: game.stage.id, success: 0, reason: game.failureReason });
  }
  if (game.mode === 'failed' && !failure.dialog.open && !rewindRequest) {
    clearInput(); clock.reset(); sdk.setGameplay(false); sound.silenceGameplay();
    failure.open(game.failureReason!); updateUI();
  }
  if (game.arrived && !settled) {
    settled = true;
    track('level_end', { level: game.stage.id, success: 1, cargo: game.deliveredItems.length });
    const reward = progress.settle(run, game.stage.id, game.stage.baseReward, game.deliveredItems);
    updateUI(); if (reward) { openGarage(reward); sound.playDeliveryCombo(reward.delivered); }
  }
  physicsMs += ((performance.now() - physicsStart) - physicsMs) * 0.1;
  renderer.update(game, paused || game.mode === 'failed' ? 0 : Math.min(elapsed, 0.05), input().throttle);
  renderer.camera.inspectTruck = garage.dialog.open;
  renderer.camera.update(game, Math.min(elapsed, 0.05), renderer.effects.cameraKick);
  renderer.draw(game, alpha);
  if (now - lastUI > 100) { updateUI(); lastUI = now; }
  scheduleFrame();
}
function scheduleFrame(): void {
  if (foreground && renderer.supported && frameRequest === undefined) frameRequest = requestAnimationFrame(frame);
}

const lifecycleReady = installLifecycle((active) => {
  foreground = active;
  sound.setHidden(!active);
  if (!active) {
    setPaused(true);
    if (frameRequest !== undefined) cancelAnimationFrame(frameRequest);
    frameRequest = undefined;
  } else {
    renderer.invalidate(); clock.reset(); lastFrame = performance.now(); scheduleFrame();
  }
}, nativeApp ? App : undefined);
if (import.meta.hot) import.meta.hot.dispose(() => {
  if (frameRequest !== undefined) cancelAnimationFrame(frameRequest);
  void lifecycleReady.then((dispose) => dispose());
});
if (!renderer.supported) {
  document.body.classList.add('webgl-unavailable');
  element('compatibility').hidden = false;
}
scheduleFrame();

// Read-only probes are development-only. Browser tests still operate the real UI.
if (import.meta.env.DEV) {
  const probe = {
    snapshot: () => ({ ...game.snapshot(), audio: sound.snapshot(), sdk: { state: sdk.state, adPending: sdk.adPending, audioMuted: sound.muted }, progress: structuredClone(progress.data), paused, palette: PALETTE, controls: input(), render: renderer.snapshot(), camera: {
      x: renderer.camera.x, y: renderer.camera.y, scale: renderer.camera.scale,
    } }),
    screenPoint: (x: number, y: number) => renderer.camera.toScreen(x, y),
  };
  Object.defineProperty(window, '__OVERLOAD__', { value: Object.freeze(probe), configurable: true });
}
