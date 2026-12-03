import type { Contact, World } from 'planck';
import type { Sandbox } from '../physics/sandbox';
import { SoundEngine, type ImpactMaterial } from './sfx';

/** Contact callbacks collect data only; play at most the strongest impact per render. */
export class GameAudio {
  private world: World | null = null;
  private readonly pending = new Map<number, { type: ImpactMaterial; tick: number; sum: number; peak: number }>();
  private readonly broken = new Set<number>();
  private closingSpeed = new WeakMap<Contact, number>();
  constructor(private sound: SoundEngine) {}
  bind(game: Sandbox): void {
    if (this.world === game.world) return;
    this.world = game.world; this.pending.clear(); this.broken.clear(); this.sound.silenceGameplay();
    this.closingSpeed = new WeakMap();
    for (const cargo of game.cargo) if (cargo.broken) this.broken.add(cargo.id);
    game.world.on('pre-solve', (contact) => {
      const manifold = contact.getWorldManifold(null), point = manifold?.points[0];
      if (!point || !manifold) return;
      const a = contact.getFixtureA().getBody().getLinearVelocityFromWorldPoint(point);
      const b = contact.getFixtureB().getBody().getLinearVelocityFromWorldPoint(point);
      this.closingSpeed.set(contact, -((b.x - a.x) * manifold.normal.x + (b.y - a.y) * manifold.normal.y));
    });
    game.world.on('post-solve', (contact, impulse) => {
      if (game.mode !== 'loading' && game.mode !== 'driving') return;
      if ((this.closingSpeed.get(contact) ?? 0) < .35) return;
      const a = contact.getFixtureA().getBody(), b = contact.getFixtureB().getBody();
      const strength = impulse.normalImpulses.reduce((sum, value) => sum + value, 0);
      for (const cargo of game.cargo) if (cargo.body === a || cargo.body === b) {
        const previous = this.pending.get(cargo.id);
        const sum = strength + (previous?.tick === game.ticks ? previous.sum : 0);
        this.pending.set(cargo.id, { type: cargo.type, tick: game.ticks, sum, peak: Math.max(previous?.peak ?? 0, sum) });
      }
    });
  }
  update(game: Sandbox, paused: boolean, throttle: number): void {
    const active = !paused && !game.arrived && game.mode === 'driving';
    const rpm = game.truck.wheels.reduce((sum, wheel) => sum + Math.abs(wheel.getAngularVelocity()), 0) / game.truck.wheels.length;
    this.sound.updateEngine(rpm / game.truck.stats.engine.maxSpeed, throttle, active);
    if (game.mode === 'rewinding' || game.mode === 'recovery') {
      this.pending.clear(); this.broken.clear(); for (const cargo of game.cargo) if (cargo.broken) this.broken.add(cargo.id); return;
    }
    let shattered = false;
    for (const cargo of game.cargo) if (cargo.broken && !this.broken.has(cargo.id)) {
      this.broken.add(cargo.id); if (!paused) shattered = this.sound.playGlassShatter() || shattered;
    }
    if (!paused && !shattered && (game.mode === 'loading' || game.mode === 'driving')) {
      const strongest = [...this.pending.entries()].filter(([id]) => !this.broken.has(id)).sort((a, b) => b[1].peak - a[1].peak)[0]?.[1];
      if (strongest) this.sound.playImpact(strongest.type, strongest.peak);
    }
    this.pending.clear();
  }
}
