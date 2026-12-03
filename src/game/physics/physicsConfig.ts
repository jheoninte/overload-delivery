/** Arcade baseline. Geometry is calibrated to the existing 5.2m truck. */
export const PHYSICS_PRESET = {
  world: { gravityY: -18, fixedStep: 1 / 60, velocityIterations: 10, positionIterations: 8 },
  truck: {
    chassisDensity: 2.2,
    chassisFriction: 0.65,
    centerOfMassOffsetY: -0.2,
    bedFriction: 1,
    bedRestitution: 0.02,
    // Lv.1 references; actual purchased stats come from state/upgrades.ts.
    wheelRadius: 0.50,
    wheelDensity: 1.5,
    wheelFriction: 1.3,
    suspensionFrequencyHz: 4,
    suspensionDampingRatio: 0.6,
    suspensionLowerTravel: -0.25,
    suspensionUpperTravel: 0.15,
    maxMotorTorque: 38,
    maxMotorSpeed: 18,
    maxMotorAcceleration: 8,
    reverseMotorSpeed: 12,
    parkingTorque: 100,
    coastingTorque: 2,
  },
  cargoDefaults: { linearDamping: 0.08, angularDamping: 0.45 },
  // Stage cargo uses these materials. Mass ratios also depend on collider area.
  cargoTypes: {
    box: { density: 0.45, friction: 0.75, restitution: 0.05 },
    safe: { density: 1.6, friction: 0.85, restitution: 0.02 },
    glass: { density: 0.6, friction: 0.55, restitution: 0.04, breakImpulse: 7.5 },
    barrel: { density: 0.8, friction: 0.65, restitution: 0.1 },
    appliance: { density: 0.55, friction: 0.7, restitution: 0.03 },
  },
};
