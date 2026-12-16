import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Palette } from '../../data/Palette';
import { VxlFile } from '../../data/VxlFile';
import { Section } from '../../data/vxl/Section';
import { TextureUtils } from '../../engine/gfx/TextureUtils';
import { VxlGeometryCache } from '../../engine/gfx/geometry/VxlGeometryCache';
import { VxlGeometryPool } from '../../engine/renderable/builder/vxlGeometry/VxlGeometryPool';
import { VxlBuilderFactory } from '../../engine/renderable/builder/VxlBuilderFactory';
import { VxlBatchedBuilder } from '../../engine/renderable/builder/VxlBatchedBuilder';
import { VxlNonBatchedBuilder } from '../../engine/renderable/builder/VxlNonBatchedBuilder';
import { plyEnabled, setPlyEnabled } from '../../engine/ply2d/config';
import { PlyVxlBuilder } from '../../engine/ply2d/PlyVxlBuilder';
import { preparePlyVolume, unitsPerSample } from '../../engine/ply2d/VoxelSprite';
import { spriteCache, disposeSprites } from '../../engine/ply2d/SpriteCache';

// A small asymmetric hull with team colours, independent of installed game data.
function hull() {
    const section = new Section();
    section.name = 'Hull';
    section.sizeX = 9;
    section.sizeY = 5;
    section.sizeZ = 3;
    section.minBounds.set(-4.5, -2.5, 0);
    section.maxBounds.set(4.5, 2.5, 3);
    for (let x = 0; x < 9; x++) for (let y = 0; y < 5; y++) {
        const voxels = Array.from({length: x < 6 ? 3 : 2}, (_, z) => ({ x, y, z, colorIndex: 17 }));
        section.spans.push({ startIndex: 0, endIndex: voxels.length - 1, voxels });
    }
    return section;
}

test('pixel VXL projection preserves remap, depth and contours and reuses translated frames', () => {
    const section = hull();
    const volume = preparePlyVolume(section)!;
    assert.equal(volume.occCount, 120);
    const scene = {};
    const cache = spriteCache(scene);
    const orientation = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-Math.PI/2, 0, Math.PI/2));
    orientation.multiplyScalar(2 * unitsPerSample);
    let disposed = 0;
    for (let i = 0; i < 16; i++) {
        const matrix = new THREE.Matrix4().makeRotationY(Math.PI * i / 8).multiply(orientation);
        const frame = cache.get(section, volume, matrix.elements);
        matrix.setPosition(701, 93, -2100);
        assert.equal(cache.get(section, volume, matrix.elements), frame);
        frame.texture.addEventListener('dispose', () => disposed++);
        const rgba = frame.texture.image.data;
        const depths = new Set<number>();
        let outline = false;
        for (let j = 0; j < rgba.length; j += 4) {
            if (!rgba[j+3]) continue;
            if (rgba[j+2] === 127) outline = true;
            else {
                assert.equal(rgba[j], 17);
                depths.add(rgba[j+3]);
            }
        }
        assert.ok(outline && depths.size > 1);
    }
    disposeSprites(scene);
    assert.equal(disposed, 16);
});

test('pixel mode retains named VXL sections and falls back for incomplete models', () => {
    const previous = plyEnabled;
    const camera = new THREE.OrthographicCamera();
    camera.rotation.y = Math.PI / 4;
    const pool = new VxlGeometryPool(new VxlGeometryCache(null, null));
    const model = new VxlFile();
    const section = hull();
    model.sections.push(section);
    const palette = new Palette(new Uint8Array(768));
    // Avoid requiring a browser canvas for the palette.
    const original = TextureUtils.cache.get(palette.hash);
    const texture = new THREE.Texture();
    TextureUtils.cache.set(palette.hash, texture);
    try {
        for (const instanced of [true, false]) {
            const factory = new VxlBuilderFactory(pool, instanced, camera);
            const create = () => factory.create(model, undefined, [palette], palette);
            const classic = instanced ? VxlBatchedBuilder : VxlNonBatchedBuilder;
            setPlyEnabled(false);
            assert.ok(create() instanceof classic);
            setPlyEnabled(true);
            const builder = create();
            assert.ok(builder instanceof PlyVxlBuilder);
            builder.build();
            const piece = builder.getSection('Hull')!;
            assert.equal(piece.geometry, pool.get(section));
            assert.equal(piece.children[0].name, 'ply2d_Hull');
            assert.ok(builder.getLocalBoundingBox());
            assert.equal(piece.castShadow, true);
            builder.setShadow(false);
            assert.equal(piece.castShadow, false);
            builder.dispose();
            model.sections.push(new Section());
            assert.ok(create() instanceof classic);
            model.sections.pop();
        }
    } finally {
        setPlyEnabled(previous);
        pool.clear();
        texture.dispose();
        if (original) TextureUtils.cache.set(palette.hash, original);
        else TextureUtils.cache.delete(palette.hash);
    }
});
