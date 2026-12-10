import * as threeExports from 'three';
import shaderPatch from './three-plugins/three.shader-patch.js?raw';
import octreeSource from './three-plugins/three.octree.js?raw';
import simplexSource from './three-plugins/SimplexNoise.js?raw';
import lightningSource from './three-plugins/LightningStrike.js?raw';
import trailSource from './three-plugins/TrailRenderer.js?raw';
import speSource from './three-plugins/SPE.min.js?raw';
import spePatchSource from './three-plugins/SPE.patch.js?raw';

function hasFunctionProperty(host: object, name: string): boolean {
  return name in host && typeof Reflect.get(host, name) === 'function';
}

function createMutableThree() {
  if (!hasFunctionProperty(threeExports, 'BufferGeometry') || !hasFunctionProperty(threeExports, 'Object3D')) {
    throw new Error('three module is missing BufferGeometry or Object3D.');
  }
  return Object.assign({}, threeExports);
}

const THREE = createMutableThree();
Object.defineProperty(globalThis, 'THREE', {
  configurable: true,
  writable: true,
  value: THREE,
});

function runLegacy(source: string, exportAssignment = ''): void {
  const run = new Function('THREE', `${source}\n${exportAssignment}`);
  run(THREE);
}

runLegacy(shaderPatch);
runLegacy(octreeSource, 'globalThis.Octree = Octree;');
runLegacy(simplexSource);
runLegacy(lightningSource);
runLegacy(trailSource);
runLegacy(speSource, 'globalThis.SPE = SPE;');
runLegacy(spePatchSource);

if (!hasFunctionProperty(THREE, 'LightningStrike') || !hasFunctionProperty(THREE, 'TrailRenderer')) {
  throw new Error('three plugins did not attach LightningStrike/TrailRenderer to the THREE global.');
}

export { THREE };
