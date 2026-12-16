import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PaletteBasicMaterial } from '../../engine/gfx/material/PaletteBasicMaterial';
import { plyEnabled, setPlyEnabled } from '../../engine/ply2d/config';
import { PlyTerrain } from '../../engine/ply2d/Terrain';
import { updateTerrainInteractions, type TerrainContact } from '../../engine/ply2d/TerrainInteractions';
import { getPlyWaterDepth } from '../../engine/ply2d/WaterDepth';
import type { PlyWater } from '../../game/map/PlyWater';
import { TheaterType } from '../../engine/TheaterType';
import { TerrainType } from '../../engine/type/TerrainType';
import { getLandType } from '../../game/type/LandType';

function theater(type: TheaterType) {
    return { type, tileSets: { getTile: () => ({ owner: { fileName: 'Shore' } }) } };
}

function fixture(type: TheaterType, water?: PlyWater) {
    const camera = new THREE.OrthographicCamera(-800, 800, 600, -600);
    const terrain = PlyTerrain.create(theater(type), camera)!;
    const row = [TerrainType.Rough, TerrainType.Shore, TerrainType.Water, TerrainType.Water, TerrainType.Water];
    const tiles = row.map((terrainType, rx) => Object.freeze({ rx, ry: 0, z: 0, tileNum: rx, landType: getLandType(terrainType) }));
    const images = new Map(tiles.map((tile, i) => [tile, { terrainType: row[i] }]));
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(tiles.flatMap(t => [256 * t.rx, 0, 0, 256 * (t.rx + 1), 0, 0]));
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new PaletteBasicMaterial({ useVertexColorMult: true });
    terrain.attach(material, geometry, images, 2, water);
    // Exercise the actual palette compile hook. Three clones its ordinary uniforms.
    const shader = { uniforms: {} } as Parameters<typeof material.onBeforeCompile>[0];
    material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    return { camera, terrain, geometry, tiles, material, shader, uniforms: shader.uniforms };
}

test('pixel terrain preserves classic and lunar rendering, tile data and shoreline boundaries', () => {
    const previous = plyEnabled;
    try {
        setPlyEnabled(false);
        assert.equal(PlyTerrain.create(theater(TheaterType.Temperate), new THREE.Camera()), undefined);
        setPlyEnabled(true);
        assert.equal(PlyTerrain.create(theater(TheaterType.Lunar), new THREE.Camera()), undefined);
        for (const climate of [TheaterType.Temperate, TheaterType.Snow, TheaterType.Desert]) {
            const { terrain, tiles, geometry, material, shader, uniforms } = fixture(climate);
            assert.deepEqual(tiles.map(getPlyWaterDepth), [0, 1, 1, 1, 2]);
            assert.deepEqual([...geometry.attributes.plySurface.array], [3, 3, 5, 5, 4, 4, 4, 4, 2, 2]);
            assert.equal(geometry.attributes.plyBank.getX(0) > 0, climate === TheaterType.Temperate);
            assert.equal(geometry.attributes.plyBank.getX(4), 0);
            assert.equal(uniforms.plyGrass.value, Number(climate === TheaterType.Temperate));
            assert.ok(geometry.attributes.position.getX(1) > geometry.attributes.position.getX(2));
            assert.equal(uniforms.plyDepth.value.format, THREE.RedFormat);
            const { width, data } = uniforms.plyDepth.value.image;
            const [left, top] = uniforms.plyDepthView.value;
            const depthAt = (rx: number) => data[(rx + 0.5 - top) * width + rx - left - 0.5];
            assert.ok(depthAt(1) > depthAt(3) && depthAt(3) > depthAt(4) && depthAt(4) > 0);
            assert.equal(depthAt(5), 0);
            assert.match(shader.fragmentShader, /diffuseColor.rgb = plyTerrainColor/);
            assert.notEqual(material.customProgramCacheKey(), new PaletteBasicMaterial().customProgramCacheKey());
            terrain.update(1234);
            assert.equal(uniforms.plySeconds.value, 1.234);
            terrain.dispose();
        }
    } finally {
        setPlyEnabled(previous);
    }
});

test('the renderer uses the match shoreline even if the scenery alone suggests a wider ford', () => {
    const previous = plyEnabled;
    setPlyEnabled(true);
    try {
        const water: PlyWater = {
            hasFords: true,
            depth: tile => ([0, 1, 1, 2, 2] as const)[(tile as { rx: number }).rx],
        };
        const { terrain, tiles, geometry } = fixture(TheaterType.Temperate, water);
        assert.deepEqual(tiles.map(getPlyWaterDepth), [0, 1, 1, 2, 2]);
        assert.equal(geometry.attributes.plySurface.getX(6), 2);
        terrain.dispose();
    } finally {
        setPlyEnabled(previous);
    }
});

test('vehicle tracks, downwash and wakes move in world space, recover, and detach on disposal', () => {
    const previous = plyEnabled;
    setPlyEnabled(true);
    try {
        const { camera, terrain, uniforms } = fixture(TheaterType.Temperate);
        const pixels: Uint8Array = uniforms.plyInteraction.value.image.data;
        const channelMax = (channel: number) => {
            let max = 0;
            for (let i = channel; i < pixels.length; i += 4) max = Math.max(max, pixels[i]);
            return max;
        };
        const hull: TerrainContact = {
            id: 3, kind: 'vehicle', x: 0, y: 0, z: 0, forwardX: 1, forwardZ: 0,
            halfWidth: 90, halfLength: 120, moving: true, water: false, strength: 1,
        };
        updateTerrainInteractions(camera, 1000, [hull]);
        const peak = channelMax(2);
        assert.ok(peak > 220 && channelMax(3) === 0);
        camera.matrixWorld.makeTranslation(6000, 0, -6000);
        updateTerrainInteractions(camera, 1100, []);
        assert.equal(channelMax(2), 0);
        camera.matrixWorld.identity();
        updateTerrainInteractions(camera, 4200, []);
        assert.ok(channelMax(2) > 0 && channelMax(2) < peak);
        updateTerrainInteractions(camera, 7500, []);
        assert.equal(channelMax(2), 0);

        const rotor: TerrainContact = { ...hull, kind: 'rotor', moving: false, halfWidth: 350 };
        updateTerrainInteractions(camera, 8000, [rotor]);
        const hovering = pixels.slice();
        assert.ok(channelMax(0) > 150 && channelMax(1) > 150);
        updateTerrainInteractions(camera, 8200, [rotor]);
        assert.ok(pixels.some((value, index) => value !== hovering[index]));
        updateTerrainInteractions(camera, 8500, [{ ...hull, water: true }]);
        assert.ok(channelMax(3) > 100 && channelMax(2) === 0);
        updateTerrainInteractions(camera, 10200, []);
        assert.equal(channelMax(3), 0);

        let released = 0;
        for (const name of ['plyInteraction', 'plyDepth', 'plyField']) {
            uniforms[name].value.addEventListener('dispose', () => released++);
        }
        terrain.dispose();
        updateTerrainInteractions(camera, 10800, [hull]);
        assert.equal(uniforms.plySeconds.value, 10.2);
        assert.equal(released, 3);
    } finally {
        setPlyEnabled(previous);
    }
});
