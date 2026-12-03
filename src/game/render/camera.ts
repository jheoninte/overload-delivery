import * as THREE from 'three';
import type { Sandbox } from '../physics/sandbox';
import { nativeBuild } from '../../platform/runtime';

export class Camera {
  readonly view = new THREE.OrthographicCamera(-12, 12, 8, -8, 0.1, 240);
  x = 3;
  y = 0;
  scale = 50;
  width = 1280;
  height = 720;
  inspectTruck = false;
  private initialized = false;
  private readonly ray = new THREE.Vector3();
  private readonly direction = new THREE.Vector3();

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    if (!this.initialized) {
      this.x = width < 600 ? 1.9 : height < 500 ? 3.7 : 3;
      this.scale = this.baseScale();
      this.initialized = true;
    }
    this.synchronize();
  }

  reset(): void { this.x = this.width < 600 ? 1.9 : this.height < 500 ? 3.7 : 3; this.y = 0; this.scale = this.baseScale(); this.synchronize(); }

  private baseScale(): number {
    return Math.min(this.width / (this.width < 600 ? (nativeBuild ? 13.2 : 14.2) : 22), this.height / 11.5);
  }

  update(game: Sandbox, dt: number, kick = 0): void {
    const truck = game.truck.chassis;
    const position = truck.getPosition();
    const vx = truck.getLinearVelocity().x;
    const driving = game.mode === 'driving';
    const loadingX = this.width < 600 ? 1.9 : this.height < 500 ? 3.7 : 3;
    const targetX = this.inspectTruck && this.width >= 1000 ? position.x + 2
      : driving ? position.x + 2.5 + Math.max(-2.5, Math.min(3.5, vx * 0.35)) : loadingX;
    const targetY = driving ? Math.max(game.terrain.heightAt(position.x), position.y - 3.3) : 0;
    const highest = game.loadedCargo().reduce((height, cargo) =>
      Math.max(height, cargo.body.getPosition().y + cargo.height / 2), position.y + 1.2);
    const zoom = Math.max(0.7, Math.min(1, 5.5 / Math.max(5.5, highest - targetY + 1)));
    const blend = 1 - Math.exp(-dt * 4);
    this.x += (targetX - this.x) * blend;
    this.y += (targetY - this.y) * blend;
    this.scale += (this.baseScale() * zoom - this.scale) * (1 - Math.exp(-dt * 2.5));
    this.synchronize(kick);
  }

  private synchronize(kick = 0): void {
    const view = this.view;
    view.left = -this.width / this.scale / 2;
    view.right = -view.left;
    view.top = this.height / this.scale / 2;
    view.bottom = -view.top;
    const targetX = this.x + (this.width / 2 - this.originX) / this.scale;
    const targetY = this.y + (this.originY - this.height / 2) / this.scale / Math.cos(Math.atan2(10, 29)) + kick;
    view.position.set(targetX + 7, targetY + 10, 28);
    view.lookAt(targetX, targetY, 0);
    view.updateProjectionMatrix();
    view.updateMatrixWorld(true);
  }

  get originX(): number { return this.width * (this.width < 600 ? 0.5 : 0.44); }
  get originY(): number { return this.height * (nativeBuild || this.width < 600 ? 0.64 : 0.72); }

  toScreen(x: number, y: number) {
    this.ray.set(x, y, 0).project(this.view);
    return { x: (this.ray.x + 1) * this.width / 2, y: (1 - this.ray.y) * this.height / 2 };
  }

  toWorld(x: number, y: number) {
    this.ray.set(x / this.width * 2 - 1, 1 - y / this.height * 2, 0).unproject(this.view);
    this.direction.set(0, 0, -1).transformDirection(this.view.matrixWorld);
    this.ray.addScaledVector(this.direction, -this.ray.z / this.direction.z);
    return { x: this.ray.x, y: this.ray.y };
  }
}
