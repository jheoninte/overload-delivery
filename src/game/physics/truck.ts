import { Box, Circle, RopeJoint, Vec2, WheelJoint, type World, type Body } from 'planck';
import { PHYSICS_PRESET } from './physicsConfig';
import { DEFAULT_UPGRADES, upgradeStats, type UpgradeLevels } from '../state/upgrades';

export interface SuspensionSettings { frequency: number; damping: number }

export function createTruck(world: World, settings: SuspensionSettings, levels: UpgradeLevels = DEFAULT_UPGRADES) {
  const config = PHYSICS_PRESET.truck;
  const stats = upgradeStats(levels);
  const bedFront = .9, bedRear = bedFront - stats.bed.length, bedCenter = (bedFront + bedRear) / 2;
  const chassis = world.createDynamicBody({
    position: Vec2(5, 1.5), angularDamping: 0.25, allowSleep: true,
  });
  const material = { density: config.chassisDensity, friction: config.chassisFriction, restitution: 0, filterGroupIndex: -1 };
  chassis.createFixture(Box(2.6, 0.2), material);
  // The bed, cab and tailgate use the same geometry as their visible silhouettes.
  const bed = chassis.createFixture(Box(stats.bed.length / 2, 0.12, Vec2(bedCenter, 0.29)), {
    ...material, friction: config.bedFriction, restitution: config.bedRestitution,
  });
  chassis.createFixture(Box(0.72, 0.63, Vec2(1.75, 0.54)), material);
  chassis.createFixture(Box(0.08, stats.bed.wallHeight / 2, Vec2(bedRear, .41 + stats.bed.wallHeight / 2)), material);

  const originalCenter = chassis.getLocalCenter().clone();
  const center = Vec2(originalCenter.x, originalCenter.y + config.centerOfMassOffsetY);
  const mass = chassis.getMass();
  // Keep inertia about the COM unchanged when translating its local position.
  chassis.setMassData({ mass, center,
    I: chassis.getInertia() + mass * (center.lengthSquared() - originalCenter.lengthSquared()),
  });

  const wheels = [-1.85, 1.8].map((offset) => {
    const wheel = world.createDynamicBody({ position: Vec2(5 + offset, 0.65) });
    wheel.createFixture(Circle(stats.tires.radius), {
      density: config.wheelDensity, friction: stats.tires.friction, restitution: 0, filterGroupIndex: -1,
    });
    return wheel;
  });
  const joints = wheels.map((wheel) => world.createJoint(WheelJoint({
    enableMotor: true, motorSpeed: 0, maxMotorTorque: config.parkingTorque,
    frequencyHz: settings.frequency, dampingRatio: settings.damping,
  }, chassis, wheel, wheel.getPosition(), Vec2(0, 1)))!);
  // Planck 1.4 WheelJoint has no translation limits. Two unilateral distance
  // constraints bound travel along its existing axis, without locking wheel rotation.
  const travelStops = wheels.flatMap((wheel) => {
    const neutral = chassis.getLocalPoint(wheel.getPosition());
    const span = 1;
    return [
      world.createJoint(new RopeJoint({ bodyA: chassis, bodyB: wheel,
        localAnchorA: Vec2(neutral.x, neutral.y + span), localAnchorB: Vec2(),
        maxLength: span - config.suspensionLowerTravel,
      }))!,
      world.createJoint(new RopeJoint({ bodyA: chassis, bodyB: wheel,
        localAnchorA: Vec2(neutral.x, neutral.y - span), localAnchorB: Vec2(),
        maxLength: span + config.suspensionUpperTravel,
      }))!,
    ];
  });
  return { chassis, wheels, joints, travelStops, bed, stats, bedFront, bedRear };
}

export type Truck = ReturnType<typeof createTruck>;

export function wheelGrounded(wheel: Body): boolean {
  for (let edge = wheel.getContactList(); edge; edge = edge.next) {
    if (edge.contact.isTouching() && !edge.contact.getFixtureA().isSensor() && !edge.contact.getFixtureB().isSensor()) return true;
  }
  return false;
}
