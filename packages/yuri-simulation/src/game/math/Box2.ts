class i extends THREE.Box2 {}

/** Value is the real class; type stays structural for duck consumers. */
export const Box2: typeof i = i;
export type Box2 = ThreeBox2Like;
