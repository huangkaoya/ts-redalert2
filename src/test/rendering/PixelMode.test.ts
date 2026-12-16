import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { IsoCoords } from '../../engine/IsoCoords';
import { TheaterType } from '../../engine/TheaterType';
import { CameraPan } from '../../engine/renderable/CameraPan';
import { CameraZoom } from '../../engine/renderable/CameraZoom';
import { MapTileIntersectHelper } from '../../engine/util/MapTileIntersectHelper';
import { loadPixelAtlases } from '../../engine/ply2d/atlases';
import { plyEnabled, setPlyEnabled } from '../../engine/ply2d/config';
import { createTreeDisguise, FoliageBatch } from '../../engine/ply2d/FoliageBatch';
import { MineralBatch } from '../../engine/ply2d/MineralBatch';
import { CameraPanHandler } from '../../gui/screen/game/worldInteraction/CameraPanHandler';
import { GraphicsOptions } from '../../gui/screen/options/GraphicsOptions';
import { getPerformanceOptions } from '../../performance/PerformanceRuntime';
import { BoxedVar } from '../../util/BoxedVar';
import { EventDispatcher } from '../../util/event';

test('pixel art is opt-in and preserves old graphics preferences', () => {
    for (const original of ['1,2,1280x720', '0,1,']) {
        const options = new GraphicsOptions();
        assert.equal(options.pixelArt.value, false);
        options.unserialize(original);
        assert.equal(options.serialize(), original);
        options.pixelArt.value = true;
        const saved = new GraphicsOptions().unserialize(options.serialize());
        assert.equal(saved.pixelArt.value, true);
        assert.deepEqual(saved.resolution.value, options.resolution.value);
        saved.unserialize(original);
        assert.equal(saved.pixelArt.value, false);
        assert.equal(saved.serialize(), original);
    }
});

test('zoom preserves tile picking and scales sticky touch panning once', () => {
    const previous = plyEnabled;
    const hitTest = getPerformanceOptions().mapTileHitTest;
    const original = hitTest.value;
    const free = new BoxedVar(false);
    const cameraPan = new CameraPan(free);
    const cameraZoom = new CameraZoom(free);
    const viewport = { x: 12, y: 8, width: 800, height: 600 };
    const onBeforeCameraUpdate = new EventDispatcher();
    const scene = { cameraPan, cameraZoom, viewport, onBeforeCameraUpdate };
    const drag = new CameraPanHandler(cameraPan, { setPointerType() {} }, new BoxedVar(1), free, scene);
    try {
        setPlyEnabled(false);
        cameraZoom.applyStep(1);
        assert.equal(cameraZoom.getZoom(), 1);
        setPlyEnabled(true);
        cameraZoom.applyStep(10);
        assert.equal(cameraZoom.getZoom(), 5);
        IsoCoords.init({ x: 512, y: 256 });
        const tiles = { getByMapCoords: (rx: number, ry: number) => ({ rx, ry, z: 0 }) };
        const picker = new MapTileIntersectHelper({ tiles }, scene);
        const tile = tiles.getByMapCoords(20, 21);
        const origin = IsoCoords.worldToScreen(0, 0);
        const center = IsoCoords.tile3dToScreen(20.5, 21.5, 0);
        const pan = { x: center.x - origin.x + 40, y: center.y - origin.y - 20 };
        cameraPan.setPanLimits({ x: -1000, y: -1000, width: 2000, height: 2000 });
        cameraPan.setPan({ ...pan });
        for (const optimized of [true, false]) {
            hitTest.value = optimized;
            for (const zoom of [1, 1.75, 5]) {
                cameraZoom.setZoom(zoom);
                const point = picker.getTileCenterScreenPoint(tile);
                assert.deepEqual(point, { x: 412 - 40 * zoom, y: 308 + 20 * zoom });
                assert.deepEqual(picker.getTileAtScreenPoint(point), tile);
            }
        }
        drag.start({ x: 100, y: 120 });
        drag.update({ x: 50, y: 135 }, true);
        onBeforeCameraUpdate.dispatch(scene, 10);
        assert.deepEqual(cameraPan.getPan(), { x: pan.x + 10, y: pan.y - 3 });
        drag.update({ x: 100, y: 120 }, true);
        onBeforeCameraUpdate.dispatch(scene, 40);
        assert.deepEqual(cameraPan.getPan(), pan);
    } finally {
        drag.dispose();
        hitTest.value = original;
        setPlyEnabled(previous);
    }
});

test('optional atlases follow tree, disguise and harvesting lifecycles', async () => {
    const previous = plyEnabled;
    const camera = new THREE.OrthographicCamera();
    const lighting = { compute: () => new THREE.Vector3(1, 1, 1) };
    const theater = { type: TheaterType.Temperate };
    const trees = () => FoliageBatch.create('map_terrain_layer', camera, lighting, theater);
    const minerals = () => MineralBatch.create('map_overlay_layer', lighting);
    const root = new THREE.Object3D();
    const detail = {
        tile: { rx: 8, ry: 3, z: 0, rampType: 0 }, art: { lightingType: 0 },
        rules: { name: 'TREE01' }, position: { worldPosition: { x: 2048, y: 0, z: 768 } },
    };
    try {
        setPlyEnabled(true);
        assert.equal(trees(), undefined);
        assert.equal(minerals(), undefined);
        const loaded: string[] = [];
        const loader = { async loadAsync(src: string) {
            loaded.push(src);
            return { src } as HTMLImageElement;
        } };
        await loadPixelAtlases(loader);
        await loadPixelAtlases(loader);
        assert.equal(new Set(loaded).size, 2);
        assert.equal(loaded.length, 2);
        const forest = trees()!;
        assert.equal(forest.matches({ ...detail, rules: { name: 'TREE01', isAnimated: true } }), false);
        forest.addObject(detail, root);
        const disguise = createTreeDisguise(theater, camera, 'TREE01')!;
        const mesh = (object: THREE.Object3D) => object.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
        const tree = mesh(root).material.uniforms;
        const mirage = mesh(disguise.target).material.uniforms;
        forest.update(2000);
        disguise.setOpacity(0.4);
        assert.equal(mirage.seconds.value, 2);
        assert.equal(mirage.atlas.value, tree.atlas.value);
        assert.equal(mirage.opacity.value, 0.4);
        assert.equal(tree.opacity.value, 1);
        forest.removeObject(detail);
        forest.addObject(detail, root);
        forest.dispose();
        disguise.dispose();
        assert.equal(root.children.length, 0);

        const deposits = minerals()!;
        const ore = { ...detail, overlayId: 102, value: 11 };
        const gems = { ...detail, overlayId: 27, value: 5 };
        deposits.addObject(ore, root);
        deposits.addObject(gems, root);
        const geometry = mesh(root).geometry;
        const original = geometry.attributes.position.array.slice();
        const indices = deposits.getObjectFrameCount() * 6;
        assert.equal(geometry.drawRange.count, indices * 2);
        deposits.setObjectFrame(ore, 0);
        assert.deepEqual(geometry.attributes.position.array, original);
        assert.ok(geometry.index!.array.slice(6, indices).every(i => i === 0));
        deposits.removeObject(ore);
        assert.equal(geometry.drawRange.count, indices);
        assert.equal(deposits.hasObject(gems), true);
        deposits.dispose();
        assert.equal(root.children.length, 0);
        setPlyEnabled(false);
        assert.equal(trees(), undefined);
        assert.equal(minerals(), undefined);
    } finally {
        setPlyEnabled(previous);
    }
});
