import * as THREE from 'three';
import type { World, Body } from 'planck';
import type { Sandbox } from '../physics/sandbox';
import { wheelGrounded } from '../physics/truck';
import { random } from './materials';

interface Particle { x: number; y: number; z: number; vx: number; vy: number; size: number; age: number; life: number; smoke: boolean; glass: boolean }

export class Effects {
  readonly mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.55, depthWrite: false }), 96);
  readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly particles: Particle[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly rng = random(508);
  private boundWorld: World | null = null;
  private readonly lastImpact = new Map<Body, number>();
  private readonly brokenSeen = new Set<number>();
  private readonly dustColor = new THREE.Color('#cbb993');
  private readonly glassColor = new THREE.Color('#a7e1d5');
  private dustTime = 0;
  private smokeTime = 0;
  private kick = 0;
  private clock = 0;
  private driverY = 0;
  private driverV = 0;
  private previousVY = 0;
  impacts = 0;
  emitted = 0;

  constructor(scene: THREE.Scene) { this.mesh.count = 0; this.mesh.frustumCulled = false; scene.add(this.mesh); }

  bind(game: Sandbox): void {
    if (this.boundWorld === game.world) return;
    this.boundWorld = game.world;
    this.particles.length = 0; this.lastImpact.clear(); this.mesh.count = 0;
    this.brokenSeen.clear();
    this.kick = this.driverY = this.driverV = this.previousVY = 0;
    game.world.on('post-solve', (contact, impulse) => {
      const a = contact.getFixtureA().getBody(), b = contact.getFixtureB().getBody();
      const cargo = game.cargo.find((item) => item.body === a || item.body === b);
      if (!cargo) return;
      const strength = impulse.normalImpulses.reduce((sum, value) => sum + value, 0);
      if (strength < 0.9 || game.ticks - (this.lastImpact.get(cargo.body) ?? -100) < 12) return;
      this.lastImpact.set(cargo.body, game.ticks);
      const point = contact.getWorldManifold(null)?.points[0];
      if (!point) return;
      this.impacts++;
      this.kick = Math.min(0.035, strength * 0.004);
      if (!this.reducedMotion.matches) {
        for (let i = 0; i < Math.min(9, 3 + Math.floor(strength)); i++) this.emit(point.x, point.y, false, 0);
      }
    });
  }

  private emit(x: number, y: number, smoke: boolean, vx: number, glass = false): void {
    if (this.particles.length >= 96) return;
    this.particles.push({ x, y, z: 0.5 + this.rng() * 0.5, vx: vx + (this.rng() - 0.5) * (smoke ? 0.3 : 2),
      vy: smoke ? 0.6 : 0.4 + this.rng() * 1.6, size: smoke ? 0.09 : 0.025 + this.rng() * 0.06,
      age: 0, life: smoke ? 1.3 : 0.45 + this.rng() * 0.35, smoke, glass });
    this.emitted++;
  }

  update(game: Sandbox, dt: number, throttle: number): void {
    this.bind(game);
    if (game.mode === 'rewinding' || game.mode === 'recovery') { this.clearForRestore(game); return; }
    for (const cargo of game.cargo) if (cargo.broken && !this.brokenSeen.has(cargo.id)) {
      this.brokenSeen.add(cargo.id);
      if (!this.reducedMotion.matches) for (let i = 0; i < 12; i++) this.emit(cargo.body.getPosition().x, cargo.body.getPosition().y, false, 0, true);
    }
    this.clock += dt;
    this.kick *= Math.exp(-dt * 22);
    const vy = game.truck.chassis.getLinearVelocity().y;
    if (dt > 0) {
      this.driverV += (-this.driverY * 80 - this.driverV * 14 - (vy - this.previousVY) * 3) * dt;
      this.driverY = Math.max(-0.045, Math.min(0.045, this.driverY + this.driverV * dt));
    }
    this.previousVY = vy;
    this.dustTime += dt; this.smokeTime += dt;
    if (!this.reducedMotion.matches && game.mode === 'driving') {
      const speed = game.truck.chassis.getLinearVelocity().x;
      if (Math.abs(speed) > 0.8 && this.dustTime > 0.075) {
        this.dustTime = 0;
        for (const wheel of game.truck.wheels) if (wheelGrounded(wheel)) this.emit(wheel.getPosition().x, wheel.getPosition().y - game.truck.stats.tires.radius, false, -speed * 0.2);
      }
      if (throttle && this.smokeTime > 0.17) {
        this.smokeTime = 0;
        const exhaust = game.truck.chassis.getWorldPoint({ x: Math.min(-2.6, game.truck.bedRear) - .36, y: -.02 });
        this.emit(exhaust.x, exhaust.y, true, -0.6);
      }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]!;
      p.age += dt;
      if (p.age >= p.life) { this.particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy -= (p.smoke ? -0.25 : 4) * dt;
      const size = p.size * (p.smoke ? 1 + p.age * 2 : 1) * (1 - p.age / p.life);
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.scale.setScalar(size); this.dummy.rotation.set(p.age, p.x, p.age * 2); this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, p.glass ? this.glassColor : this.dustColor);
    }
    this.mesh.count = this.particles.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  get cameraKick(): number { return this.reducedMotion.matches ? 0 : this.kick * Math.sin(this.clock * 52); }
  clearForRestore(game: Sandbox): void {
    this.particles.length = 0; this.mesh.count = 0; this.lastImpact.clear(); this.brokenSeen.clear();
    for (const cargo of game.cargo) if (cargo.broken) this.brokenSeen.add(cargo.id);
    this.kick = this.driverY = this.driverV = this.previousVY = 0;
  }
  get driverOffset(): number { return this.reducedMotion.matches ? 0 : this.driverY; }
  get activeParticles(): number { return this.particles.length; }
}
