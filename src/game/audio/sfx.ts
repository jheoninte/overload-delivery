export type ImpactMaterial = 'box' | 'safe' | 'glass' | 'barrel' | 'appliance';
type VoiceKind = 'impact' | 'shatter' | 'combo' | 'rewind';
const NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5] as const;
const clamp = (value: number, min: number, max: number) => Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : min;
const browserContext = (): AudioContext => {
  const Host = globalThis.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Host) throw new Error('Web Audio unavailable');
  return new Host();
};

/** One lazy context, two persistent engine oscillators and at most 24 short voices. */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private mix: DynamicsCompressorNode | null = null;
  private noise: AudioBuffer | null = null;
  private engine: { low: OscillatorNode; sub: OscillatorNode; filter: BiquadFilterNode; gain: GainNode } | null = null;
  private readonly voices = new Map<AudioScheduledSourceNode, { nodes: AudioNode[]; kind: VoiceKind }>();
  private readonly targets = new Map<AudioParam, number>();
  private adMuted = false;
  private hidden = false;
  private userMuted = false;
  private available = true;
  private lastImpact = -Infinity;
  private lastShatter = -Infinity;
  private engineHz = 0;
  private engineActive = false;
  private readonly played = { impact: 0, shatter: 0, combo: 0, rewind: 0 };
  private readonly impacts: Record<ImpactMaterial, number> = { box: 0, safe: 0, glass: 0, barrel: 0, appliance: 0 };
  private maxVoices = 0;
  constructor(private createContext: () => AudioContext = browserContext) {}
  get muted(): boolean { return this.adMuted || this.hidden || this.userMuted; }
  get enabled(): boolean { return !this.userMuted; }
  async unlock(): Promise<void> {
    if (this.muted) return;
    try {
      if (this.ctx?.state === 'closed') this.dispose();
      if (!this.ctx) {
        this.ctx = this.createContext(); this.master = this.ctx.createGain(); this.mix = this.ctx.createDynamicsCompressor();
        this.mix.threshold.value = -14; this.mix.knee.value = 10; this.mix.ratio.value = 5;
        this.mix.attack.value = .003; this.mix.release.value = .15;
        this.mix.connect(this.master); this.master.connect(this.ctx.destination); this.applyMute();
        this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
        const data = this.noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        this.initEngine();
      }
      // Safari may report "interrupted" after an interruption, rather than suspended.
      if (this.ctx.state !== 'running') await this.ctx.resume().catch(() => {});
    } catch { this.available = false; this.dispose(); }
  }
  setMuted(value: boolean): void { this.adMuted = value; this.applyMute(); }
  setHidden(value: boolean): void { this.hidden = value; this.applyMute(); }
  setUserMuted(value: boolean): void { this.userMuted = value; this.applyMute(); }
  private applyMute(): void {
    if (this.master && this.ctx) {
      this.master.gain.cancelScheduledValues(this.ctx.currentTime);
      this.master.gain.setValueAtTime(this.muted ? 0 : .55, this.ctx.currentTime);
    }
    if (this.muted) this.silenceGameplay();
  }
  private initEngine(): void {
    const ctx = this.ctx!, low = ctx.createOscillator(), sub = ctx.createOscillator(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    low.type = 'sawtooth'; low.frequency.value = 52; sub.type = 'square'; sub.frequency.value = 26;
    filter.type = 'lowpass'; filter.frequency.value = 180; filter.Q.value = 1.6; gain.gain.value = 0;
    low.connect(filter); sub.connect(filter); filter.connect(gain); gain.connect(this.mix!);
    low.start(); sub.start(); this.engine = { low, sub, filter, gain };
  }
  private target(param: AudioParam, value: number, seconds: number, tolerance: number): void {
    if (Math.abs(value - (this.targets.get(param) ?? Infinity)) < tolerance) return;
    const now = this.ctx!.currentTime;
    param.cancelScheduledValues(now); param.setTargetAtTime(value, now, seconds); this.targets.set(param, value);
  }
  updateEngine(speedRatio: number, throttle: number, active: boolean): void {
    const engine = this.engine;
    this.engineActive = !!engine && active && !this.muted && this.ctx?.state === 'running';
    if (!engine || !this.ctx) return;
    if (!this.engineActive) { this.target(engine.gain.gain, 0, .04, .001); return; }
    const speed = clamp(speedRatio, 0, 1.2), gas = clamp(Math.abs(throttle), 0, 1);
    this.engineHz = 48 + speed * 85 + gas * 22;
    this.target(engine.low.frequency, this.engineHz, .05, .1);
    this.target(engine.sub.frequency, this.engineHz * .5, .05, .05);
    this.target(engine.filter.frequency, 160 + speed * 420 + gas * 300, .05, 1);
    // Engine is the continuous bed; leave headroom for short cargo/coin cues.
    this.target(engine.gain.gain, .025 + gas * .025, .06, .001);
  }
  private canPlay(count: number): boolean { return !!this.ctx && !!this.mix && this.ctx.state === 'running' && !this.muted && this.voices.size + count <= 24; }
  private track(source: AudioScheduledSourceNode, nodes: AudioNode[], kind: VoiceKind, at: number, duration: number): void {
    this.voices.set(source, { nodes, kind }); this.maxVoices = Math.max(this.maxVoices, this.voices.size);
    source.onended = () => { source.disconnect(); nodes.forEach((node) => node.disconnect()); this.voices.delete(source); };
    source.start(at); source.stop(at + duration);
  }
  private tone(frequency: number, end: number, type: OscillatorType, volume: number, duration: number, at: number, kind: VoiceKind): void {
    const ctx = this.ctx!, source = ctx.createOscillator(), gain = ctx.createGain(); source.type = type;
    source.frequency.setValueAtTime(frequency, at);
    if (frequency !== end) source.frequency.exponentialRampToValueAtTime(end, at + duration * .85);
    gain.gain.setValueAtTime(.0001, at); gain.gain.linearRampToValueAtTime(Math.max(.0002, volume), at + .004);
    gain.gain.exponentialRampToValueAtTime(.0001, at + duration);
    source.connect(gain); gain.connect(this.mix!); this.track(source, [gain], kind, at, duration + .01);
  }
  private burst(type: BiquadFilterType, frequency: number, volume: number, duration: number, kind: VoiceKind): void {
    const ctx = this.ctx!, now = ctx.currentTime, source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    source.buffer = this.noise; filter.type = type; filter.frequency.value = frequency;
    gain.gain.setValueAtTime(.0001, now); gain.gain.linearRampToValueAtTime(volume, now + .003);
    gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
    source.connect(filter); filter.connect(gain); gain.connect(this.mix!);
    this.track(source, [filter, gain], kind, now, duration + .01);
  }
  playImpact(material: ImpactMaterial, impulse: number): boolean {
    if (!Number.isFinite(impulse) || impulse <= 1.2 || !this.canPlay(3)) return false;
    const now = this.ctx!.currentTime;
    if (now - this.lastImpact < .06) return false;
    this.lastImpact = now;
    const intensity = clamp((impulse - 1.2) / 10, .015, 1);
    if (material === 'glass') this.clink(now, intensity, 'impact');
    else if (material === 'safe' || material === 'barrel') {
      const base = material === 'safe' ? 110 : 90;
      this.tone(base, base * .65, 'sine', .28 * intensity, .24, now, 'impact');
      this.tone(material === 'safe' ? 293 : 221, 160, 'triangle', .1 * intensity, .24, now, 'impact');
    } else {
      this.tone(material === 'appliance' ? 175 : 150, 42, 'triangle', .25 * intensity, .12, now, 'impact');
      this.burst('bandpass', 550, .045 * intensity, .07, 'impact');
    }
    this.played.impact++; this.impacts[material]++; return true;
  }
  private clink(at: number, intensity: number, kind: VoiceKind): void {
    for (const frequency of [1850, 2640, 3420]) this.tone(frequency, frequency, 'sine', .055 * intensity, .18, at, kind);
  }
  playGlassShatter(): boolean {
    if (!this.canPlay(4) || this.ctx!.currentTime - this.lastShatter < .08) return false;
    this.lastShatter = this.ctx!.currentTime; this.lastImpact = this.lastShatter;
    this.burst('highpass', 2400, .24, .35, 'shatter'); this.clink(this.lastShatter, 1, 'shatter'); this.played.shatter++; return true;
  }
  playComboChime(comboIndex: number, at = this.ctx?.currentTime ?? 0): boolean {
    if (!this.canPlay(1)) return false;
    const frequency = NOTES[Math.floor(clamp(comboIndex, 0, NOTES.length - 1))]!;
    this.tone(frequency, frequency, 'triangle', .17, .25, Math.max(at, this.ctx!.currentTime), 'combo'); this.played.combo++; return true;
  }
  playDeliveryCombo(count: number): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < Math.floor(clamp(count, 0, 9)); i++) this.playComboChime(i, now + i * .11);
  }
  playRewindWhoosh(durationSec = .8): boolean {
    if (!this.canPlay(1)) return false;
    const duration = clamp(durationSec, .1, 2), ctx = this.ctx!, now = ctx.currentTime, source = ctx.createOscillator(), gain = ctx.createGain();
    source.type = 'sawtooth'; source.frequency.setValueAtTime(180, now);
    source.frequency.exponentialRampToValueAtTime(820, now + duration * .7); source.frequency.exponentialRampToValueAtTime(220, now + duration);
    gain.gain.setValueAtTime(.0001, now); gain.gain.linearRampToValueAtTime(.07, now + .025); gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
    source.connect(gain); gain.connect(this.mix!); this.track(source, [gain], 'rewind', now, duration + .02); this.played.rewind++; return true;
  }
  stopEffects(): void {
    for (const [source, voice] of this.voices) { try { source.stop(); } catch { /* Already stopped. */ } source.disconnect(); voice.nodes.forEach((node) => node.disconnect()); }
    this.voices.clear(); this.lastImpact = this.lastShatter = -Infinity;
  }
  silenceGameplay(): void {
    this.stopEffects(); this.engineActive = false;
    if (this.engine && this.ctx) { this.engine.gain.gain.cancelScheduledValues(this.ctx.currentTime); this.engine.gain.gain.setValueAtTime(0, this.ctx.currentTime); this.targets.delete(this.engine.gain.gain); }
  }
  dispose(): void {
    this.silenceGameplay();
    if (this.engine) {
      for (const oscillator of [this.engine.low, this.engine.sub]) { try { oscillator.stop(); } catch { /* Context may already be closed. */ } }
      Object.values(this.engine).forEach((node) => node.disconnect());
    }
    this.master?.disconnect(); this.mix?.disconnect();
    if (this.ctx?.state !== 'closed') void this.ctx?.close().catch(() => {});
    this.ctx = null; this.master = null; this.mix = null; this.engine = null; this.noise = null; this.targets.clear();
  }
  snapshot() { return { context: this.ctx?.state ?? (this.available ? 'locked' : 'unavailable'), enabled: this.enabled, muted: this.muted,
    engineActive: this.engineActive, engineHz: this.engineHz, voices: this.voices.size, maxVoices: this.maxVoices,
    played: { ...this.played }, impacts: { ...this.impacts }, noiseBytes: (this.noise?.length ?? 0) * 4 }; }
}
