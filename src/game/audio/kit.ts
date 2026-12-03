import type { ImpactMaterial } from './sfx';

/** Toy workshop: short physical resonances, soft mallets and a warm combustion bed. */
export const AUDIO_PROFILE = {
  id: 'miniature-workshop', fidelity: 'modern-procedural', bgm: 'event-music',
  voiceLimit: 48, reservedConsequenceVoices: 12, roomSeconds: .32,
  sfxMaxSeconds: 2.05, jingleMaxSeconds: 1.8,
} as const;

export interface Resonance { hz: number; end: number; gain: number; decay: number }
export interface MaterialSound { modes: readonly Resonance[]; noiseHz: number; noiseGain: number; noiseDecay: number; room: number }
export const MATERIAL_SOUNDS: Record<ImpactMaterial, MaterialSound> = {
  box: { modes: [
    { hz: 162, end: 72, gain: .31, decay: .105 }, { hz: 337, end: 286, gain: .10, decay: .052 },
  ], noiseHz: 870, noiseGain: .16, noiseDecay: .065, room: .035 },
  safe: { modes: [
    { hz: 106, end: 91, gain: .32, decay: .28 }, { hz: 287, end: 281, gain: .12, decay: .36 },
    { hz: 713, end: 705, gain: .055, decay: .19 }, { hz: 1429, end: 1417, gain: .035, decay: .085 },
  ], noiseHz: 1850, noiseGain: .15, noiseDecay: .028, room: .13 },
  glass: { modes: [
    { hz: 1850, end: 1846, gain: .10, decay: .32 }, { hz: 2640, end: 2634, gain: .065, decay: .24 },
    { hz: 3420, end: 3417, gain: .04, decay: .15 },
  ], noiseHz: 4600, noiseGain: .035, noiseDecay: .022, room: .16 },
  barrel: { modes: [
    { hz: 86, end: 65, gain: .32, decay: .32 }, { hz: 191, end: 175, gain: .13, decay: .23 },
    { hz: 409, end: 393, gain: .08, decay: .16 },
  ], noiseHz: 640, noiseGain: .17, noiseDecay: .055, room: .10 },
  appliance: { modes: [
    { hz: 176, end: 84, gain: .26, decay: .15 }, { hz: 472, end: 446, gain: .11, decay: .23 },
    { hz: 1163, end: 1097, gain: .05, decay: .11 },
  ], noiseHz: 1370, noiseGain: .15, noiseDecay: .045, room: .09 },
};

export type GameCue = 'depart' | 'failure' | 'upgrade';
export interface CueNote { hz: number; at: number; duration: number; gain: number }
export const GAME_CUES: Record<GameCue, readonly CueNote[]> = {
  depart: [ { hz: 196, at: 0, duration: .16, gain: .14 }, { hz: 293.66, at: .09, duration: .18, gain: .13 }, { hz: 392, at: .18, duration: .32, gain: .15 } ],
  failure: [ { hz: 293.66, at: 0, duration: .30, gain: .16 }, { hz: 246.94, at: .18, duration: .32, gain: .14 }, { hz: 196, at: .39, duration: .52, gain: .15 } ],
  upgrade: [ { hz: 392, at: 0, duration: .18, gain: .15 }, { hz: 493.88, at: .09, duration: .21, gain: .14 }, { hz: 587.33, at: .18, duration: .24, gain: .13 }, { hz: 783.99, at: .30, duration: .46, gain: .15 } ],
};
