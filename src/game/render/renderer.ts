import * as THREE from 'three';
import WebGL from 'three/addons/capabilities/WebGL.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import type { World, Body, PolygonShape, CircleShape } from 'planck';
import type { Sandbox } from '../physics/sandbox';
import { Camera } from './camera';
import { createCargoModel, createSuspension, poseSuspension, createTruckModel, createWheelModel } from './models';
import { createEnvironment } from './environment';
import { Effects } from './effects';
import { disposeTree } from './materials';
import { nativeBuild } from '../../platform/runtime';
export { PALETTE } from './materials';

export class Renderer {
  readonly camera = new Camera();
  private readonly scene = new THREE.Scene();
  private readonly gl: THREE.WebGLRenderer | null;
  private truck = createTruckModel();
  private wheels = [createWheelModel(), createWheelModel()];
  private springs = [createSuspension(), createSuspension()];
  private readonly cargo = new Map<number, ReturnType<typeof createCargoModel>>();
  private readonly dropGuide = new LineSegments2(
    new LineSegmentsGeometry().setPositions([0, 0, 0, 0, 0, 0]),
    new LineMaterial({ color: '#80ffb1', linewidth: 2.2, dashed: true, dashSize: .12, gapSize: .10,
      depthTest: false, depthWrite: false, transparent: true, opacity: .9, toneMapped: false }),
  );
  private readonly debugRoot = new THREE.Group();
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly sun = new THREE.DirectionalLight('#ffe4b1', 3.1);
  private environment: ReturnType<typeof createEnvironment> | null = null;
  readonly effects: Effects;
  private world: World | null = null;
  private stageId = 0;
  private debugObjects: { body: Body; root: THREE.Group }[] = [];
  private adaptiveRatio = 1;
  private slowFrames = 0;
  private lowQuality = false;
  private presentationTime = 0;
  private lastSignature: number[] = [];
  debug = false;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.effects = new Effects(this.scene);
    if (!WebGL.isWebGL2Available()) { this.gl = null; return; }
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.gl.setClearColor('#b3c9b2');
    this.gl.outputColorSpace = THREE.SRGBColorSpace;
    this.gl.toneMapping = THREE.ACESFilmicToneMapping;
    this.gl.toneMappingExposure = nativeBuild ? 1.05 : 1.08;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.scene.fog = new THREE.Fog('#c8d2b4', 33, 95);
    this.scene.add(new THREE.HemisphereLight(nativeBuild ? '#e3f1ff' : '#dce8d6', '#6b573d', nativeBuild ? 1.5 : 2.25));
    if (nativeBuild) { this.sun.color.set('#fff1dc'); this.sun.intensity = 2.5; }
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(canvas.clientWidth < 700 ? 1024 : 2048);
    this.sun.shadow.camera.left = -17; this.sun.shadow.camera.right = 17;
    this.sun.shadow.camera.top = 14; this.sun.shadow.camera.bottom = -10;
    this.sun.shadow.camera.near = 1; this.sun.shadow.camera.far = 70;
    this.sun.shadow.bias = -0.0003;
    this.sun.shadow.normalBias = 0.035;
    this.sun.shadow.radius = 3;
    this.scene.add(this.sun, this.sun.target);
    this.scene.add(this.truck.root, ...this.wheels, ...this.springs.map((assembly) => assembly.root), this.debugRoot);
    this.dropGuide.visible = false; this.dropGuide.renderOrder = 12;
    this.dropGuide.frustumCulled = false; this.dropGuide.computeLineDistances();
    this.scene.add(this.dropGuide);
    this.scene.updateMatrixWorld(true);
  }

  get supported(): boolean { return this.gl !== null; }
  invalidate(): void { this.lastSignature = []; }

  resize(): void {
    this.invalidate();
    const width = this.canvas.clientWidth, height = this.canvas.clientHeight;
    this.camera.resize(width, height);
    this.adaptiveRatio = Math.min(window.devicePixelRatio || 1, width < 700 ? 1.5 : 2);
    this.gl?.setPixelRatio(this.adaptiveRatio);
    this.gl?.setSize(width, height, false);
  }

  update(game: Sandbox, dt: number, throttle: number): void {
    if (!this.gl) return;
    this.presentationTime += Math.max(0, Math.min(.05, dt));
    if (this.world !== game.world) this.bindWorld(game);
    this.effects.update(game, dt, throttle);
    // One-way quality reduction keeps a slow GPU from oscillating between modes.
    if (dt >= 0.032) this.slowFrames++;
    else this.slowFrames = Math.max(0, this.slowFrames - 1);
    if (this.slowFrames > 45 && !this.lowQuality) {
      this.lowQuality = true;
      this.adaptiveRatio = 1;
      this.gl.setPixelRatio(1);
      this.gl.shadowMap.enabled = false;
      // Shadow defines are compiled into each material. Without invalidation,
      // existing parcels retain the old shadow sampler (and a frozen shadow map).
      this.scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) material.needsUpdate = true;
      });
      this.invalidate();
      this.slowFrames = 0;
    }
  }

  private bindWorld(game: Sandbox): void {
    for (const root of [this.truck.root, ...this.wheels, ...this.springs.map((assembly) => assembly.root)]) { this.scene.remove(root); disposeTree(root); }
    this.truck = createTruckModel(game.levels);
    this.wheels = [createWheelModel(game.levels.tires), createWheelModel(game.levels.tires)];
    this.springs = [createSuspension(game.levels.suspension), createSuspension(game.levels.suspension)];
    const wheelScale = game.truck.stats.tires.radius / .61;
    for (const wheel of this.wheels) wheel.scale.setScalar(wheelScale);
    this.scene.add(this.truck.root, ...this.wheels, ...this.springs.map((assembly) => assembly.root));
    this.world = game.world;
    this.stageId = game.stage.id;
    this.lastSignature = [];
    if (this.environment) { this.scene.remove(this.environment.root); disposeTree(this.environment.root); }
    this.environment = createEnvironment(this.scene, game.terrain, game.stage.theme);
    for (const visual of this.cargo.values()) { this.scene.remove(visual.root); disposeTree(visual.root); }
    this.cargo.clear();
    for (const cargo of game.cargo) {
      const visual = createCargoModel(cargo);
      this.cargo.set(cargo.id, visual); this.scene.add(visual.root);
    }
    for (const object of this.debugObjects) {
      object.root.traverse((child) => {
        if (child instanceof THREE.Line) {
          child.geometry.dispose();
          for (const material of Array.isArray(child.material) ? child.material : [child.material]) material.dispose();
        }
      });
      this.debugRoot.remove(object.root);
    }
    this.debugObjects = game.dynamicBodies().map((body) => {
      const root = new THREE.Group();
      for (let fixture = body.getFixtureList(); fixture; fixture = fixture.getNext()) {
        const shape = fixture.getShape();
        const points: THREE.Vector3[] = [];
        if (shape.getType() === 'polygon') {
          const vertices = (shape as PolygonShape).m_vertices;
          for (const p of [...vertices, vertices[0]!]) points.push(new THREE.Vector3(p.x, p.y, 1.16));
        } else if (shape.getType() === 'circle') {
          const circle = shape as CircleShape;
          for (let i = 0; i <= 40; i++) points.push(new THREE.Vector3(circle.m_p.x + Math.cos(i * Math.PI / 20) * circle.m_radius, circle.m_p.y + Math.sin(i * Math.PI / 20) * circle.m_radius, 1.16));
        }
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: '#9afae7', depthTest: false, transparent: true, opacity: 0.9 }));
        line.renderOrder = 10; root.add(line);
      }
      this.debugRoot.add(root); return { body, root };
    });
  }

  draw(game: Sandbox, alpha: number): void {
    if (!this.gl) return;
    if (this.world !== game.world) this.bindWorld(game);
    const signature = [this.camera.width, this.camera.height, this.camera.x, this.camera.y, this.camera.scale, this.debug ? 1 : 0,
      game.grabbed?.id ?? -1, game.packer.dragging?.isValidDrop ? 1 : 0,
      this.effects.reducedMotion.matches ? 1 : 0,
      game.grabbed && !this.effects.reducedMotion.matches ? this.presentationTime : 0,
      ...game.cargo.map((cargo) => Math.min(.12, game.ticks / 60 - (game.packer.placedAt.get(cargo.id) ?? -1))), this.effects.driverOffset, this.effects.cameraKick, this.lowQuality ? 1 : 0,
      ...game.cargo.map((cargo) => cargo.broken ? 1 : 0)];
    for (const body of game.dynamicBodies()) {
      const p = game.pose(body, alpha); signature.push(p.x, p.y, p.angle);
    }
    const stationary = signature.length === this.lastSignature.length
      && signature.every((value, i) => Math.abs(value - this.lastSignature[i]!) < 0.00003);
    if (stationary && !this.effects.activeParticles) return;
    this.lastSignature = signature;
    const pose = game.pose(game.truck.chassis, alpha);
    this.truck.flame.visible = game.levels.engine === 10 && game.mode === 'driving' && !game.arrived && game.truck.joints[0]!.getMotorSpeed() < -1 && !this.effects.reducedMotion.matches;
    this.truck.flame.scale.x = .85 + .15 * Math.sin(game.ticks * 1.7);
    this.truck.root.position.set(pose.x, pose.y, 0);
    this.truck.root.rotation.z = pose.angle;
    this.truck.driver.position.y = 0.7 + this.effects.driverOffset;
    this.truck.driver.rotation.z = Math.max(-0.1, Math.min(0.1, -game.truck.chassis.getAngularVelocity() * 0.035));
    for (const [index, body] of game.truck.wheels.entries()) {
      const wheel = game.pose(body, alpha);
      const visual = this.wheels[index]!;
      visual.position.set(wheel.x, wheel.y, 0); visual.rotation.z = wheel.angle;
      poseSuspension(this.springs[index]!, pose, wheel, index);
    }
    for (const cargo of game.cargo) {
      const visual = this.cargo.get(cargo.id)!;
      visual.root.visible = !cargo.broken;
      const p = cargo === game.grabbed ? { ...cargo.body.getPosition(), angle: cargo.body.getAngle() } : game.pose(cargo.body, alpha);
      visual.root.position.set(p.x, p.y, 0); visual.root.rotation.z = p.angle;
      const ghost = cargo === game.grabbed;
      // A transparent preview must not leave an opaque shadow on its destination.
      visual.root.traverse((object) => { if (object instanceof THREE.Mesh) object.castShadow = !ghost; });
      if (ghost) visual.highlight.update(!!game.packer.dragging?.isValidDrop, this.presentationTime, this.effects.reducedMotion.matches);
      else visual.highlight.hide();
      for (const saved of visual.ghostMaterials) {
        const transparent = ghost || saved.transparent;
        if (saved.material.transparent !== transparent) { saved.material.transparent = transparent; saved.material.needsUpdate = true; }
        saved.material.opacity = ghost ? saved.opacity * .36 : saved.opacity;
        saved.material.depthWrite = ghost ? false : saved.depthWrite;
      }
      const elapsed = game.ticks / 60 - (game.packer.placedAt.get(cargo.id) ?? -1);
      const squash = !ghost && !this.effects.reducedMotion.matches && elapsed >= 0 && elapsed < .12 ? .12 * (1 - elapsed / .12) : 0;
      visual.root.scale.set(1 + squash, 1 - squash, 1);
      visual.root.position.y -= cargo.height * squash / 2;
    }
    const packing = game.packer.dragging;
    this.dropGuide.visible = !!packing?.isValidDrop;
    if (packing) {
      const start = this.dropGuide.geometry.getAttribute('instanceStart');
      const end = this.dropGuide.geometry.getAttribute('instanceEnd');
      const top = packing.worldPos.y - game.packer.halfExtents.y, bottom = game.dropZone().minY;
      start.setXYZ(0, packing.worldPos.x, top, 1.2); start.needsUpdate = true;
      end.setXYZ(0, packing.worldPos.x, bottom, 1.2); end.needsUpdate = true;
      const distance = this.dropGuide.geometry.getAttribute('instanceDistanceEnd');
      distance.setX(0, Math.abs(top - bottom)); distance.needsUpdate = true;
    }
    this.debugRoot.visible = this.debug;
    if (this.debug) for (const object of this.debugObjects) {
      const p = game.pose(object.body, alpha);
      object.root.visible = object.body.isActive();
      object.root.position.set(p.x, p.y, 0); object.root.rotation.z = p.angle;
    }
    const x = this.camera.x;
    const groundY = game.terrain.heightAt(x);
    this.sun.position.set(x - 10, groundY + 17, 10);
    this.sun.target.position.set(x + 1, groundY, 0);
    this.environment!.distant.position.x = x * 0.8;
    this.environment!.middle.position.x = x * 0.5;
    for (const surface of this.environment!.moving) {
      const p = game.pose(surface.body, alpha); surface.root.position.set(p.x, p.y, 0); surface.root.rotation.z = p.angle;
    }
    this.gl.render(this.scene, this.camera.view);
  }

  pickCargo(game: Sandbox, x: number, y: number, touch = false): { x: number; y: number } | null {
    // A reset can replace physics bodies before the next frame binds their models.
    if (!this.gl || this.world !== game.world) return null;
    this.pointer.set(x / this.camera.width * 2 - 1, 1 - y / this.camera.height * 2);
    this.raycaster.setFromCamera(this.pointer, this.camera.view);
    const meshes = game.cargo.filter((cargo) => !cargo.broken).map((cargo) => this.cargo.get(cargo.id)!.mesh);
    const hits = this.raycaster.intersectObjects(meshes, false);
    for (const hit of hits) {
      let root = hit.object;
      while (root.parent && root.userData.cargoId === undefined) root = root.parent;
      const id = root.userData.cargoId as number | undefined;
      if (id === undefined) continue;
      const cargo = game.cargo[id]!;
      const local = root.worldToLocal(hit.point.clone());
      const anchor = {
        x: Math.max(-cargo.width / 2 + 0.025, Math.min(cargo.width / 2 - 0.025, local.x)),
        y: Math.max(-cargo.height / 2 + 0.025, Math.min(cargo.height / 2 - 0.025, local.y)),
      };
      if (cargo.radius) {
        const length = Math.hypot(anchor.x, anchor.y), maximum = cargo.radius - 0.025;
        if (length > maximum) { anchor.x *= maximum / length; anchor.y *= maximum / length; }
      }
      const world = cargo.body.getWorldPoint(anchor);
      return { x: world.x, y: world.y };
    }
    if (touch) {
      // Small parcels keep their exact collider, but offer a forgiving finger target.
      let nearest = 22;
      let selected: { x: number; y: number } | null = null;
      for (const cargo of game.cargo) {
        if (cargo.broken) continue;
        const root = this.cargo.get(cargo.id)!.root;
        const point = root.localToWorld(new THREE.Vector3(0, 0, Math.min(1.05, cargo.width) / 2)).project(this.camera.view);
        const distance = Math.hypot((point.x + 1) * this.camera.width / 2 - x, (1 - point.y) * this.camera.height / 2 - y);
        if (distance < nearest) { nearest = distance; selected = { ...cargo.body.getPosition() }; }
      }
      return selected;
    }
    return null;
  }

  snapshot() {
    return { backend: 'webgl-2.5d', stageId: this.stageId, cargoModels: this.cargo.size, movingSurfaces: this.environment?.moving.length ?? 0, drawCalls: this.gl?.info.render.calls ?? 0,
      triangles: this.gl?.info.render.triangles ?? 0, pixelRatio: this.adaptiveRatio,
      turboVisible: this.truck.flame.visible, particles: this.effects.activeParticles, impacts: this.effects.impacts,
      emitted: this.effects.emitted, shadows: this.gl?.shadowMap.enabled ?? false };
  }
}
