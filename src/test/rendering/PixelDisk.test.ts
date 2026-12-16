import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RenderableContainer } from '../../engine/gfx/RenderableContainer';
import { plyEnabled, setPlyEnabled } from '../../engine/ply2d/config';
import { registerVehicleFx, updateBattleFx, disposeBattleFx } from '../../engine/ply2d/BattleFx';
import { isPlyDiskLaser, PlyDiskLaser, registerDiskAnchor } from '../../engine/ply2d/DiskLaser';
import { ZoneType } from '../../game/gameobject/unit/ZoneType';
import { LandType } from '../../game/type/LandType';

test('only pixel DISK lasers replace the default laser path', () => {
    const before = plyEnabled;
    const disk = { name: 'DISK' };
    const laser = { name: 'DiskLaser', isLaser: true };
    try {
        setPlyEnabled(false);
        assert.equal(isPlyDiskLaser(disk, laser), false);
        setPlyEnabled(true);
        assert.equal(isPlyDiskLaser({ name: 'ATESLA' }, laser), false);
        assert.equal(isPlyDiskLaser(disk, { name: 'Drain', isLaser: false }), false);
        assert.equal(isPlyDiskLaser(disk, { name: 'DiskLaserE', isLaser: false }), true);
        assert.equal(isPlyDiskLaser(disk, { name: 'ModdedBeam', isLaser: true }), true);
    } finally { setPlyEnabled(before); }
});

test('disk core and halo originate beneath the center, preserve depth and respect the shroud', () => {
    const before = plyEnabled;
    const scene = new THREE.Scene();
    scene.position.set(-1, 0, -1);
    const camera = new THREE.OrthographicCamera();
    const container = new RenderableContainer(scene);
    const disk = {
        id: 2, name: 'DISK', rules: {}, art: {}, isDestroyed: false, zone: ZoneType.Air,
        tile: { z: 0, landType: LandType.Clear, onBridgeLandType: undefined },
        isMoving: true, direction: 0, onBridge: false,
    };
    const victim = { name: 'HTNK', isDestroyed: false };
    const source = new THREE.Object3D(), target = new THREE.Object3D();
    source.position.set(100, 500, 70);
    target.position.set(300, 0, 320);
    target.userData.id = 3;
    scene.add(source, target);
    const mesh = (name: string) => scene.getObjectByName(name) as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
    const frame = (time: number, explored: (x: number) => boolean) => {
        container.update(time);
        scene.updateMatrixWorld();
        updateBattleFx(scene, camera, time, explored);
    };
    try {
        setPlyEnabled(true);
        registerVehicleFx(source, disk, {
            getLocalBoundingBox: () => new THREE.Box3(new THREE.Vector3(-90, -90, -12), new THREE.Vector3(90, 90, 60)),
        });
        registerDiskAnchor(target, victim);
        const shot = new PlyDiskLaser(source.position, target.position, disk, victim, [], 200);
        shot.setContainer(container);
        container.add(shot);
        frame(0, x => x > 100);
        assert.equal(scene.userData.plyFlashes.length, 0);
        frame(20, () => true);
        assert.equal(shot.from.x, 99);
        assert.equal(shot.from.z, 69);
        assert.ok(shot.from.y < 488 && shot.from.y > 485);
        for (const name of ['ply_beam', 'ply_beam_glow']) {
            const beam = mesh(name);
            assert.ok(beam.visible && beam.material.depthTest && !beam.material.depthWrite);
            const position = beam.geometry.getAttribute('position');
            assert.ok(Math.abs((position.getX(0) + position.getX(2)) / 2 - shot.from.x) < .001);
            assert.equal(position.getZ(0), 69);
            assert.equal(position.getZ(1), 319);
        }
        target.position.x = 450;
        frame(50, x => x < 450);
        assert.equal(shot.hit.x, 299);
        assert.equal(mesh('ply_beam').visible, false);
        assert.equal(scene.userData.plyFlashes.length, 0);
        frame(210, () => true);
        assert.equal(mesh('ply_beam').visible, false);
        assert.equal(mesh('ply_discharge').visible, true);
        frame(500, () => true);
        assert.equal(container.getChildren().length, 0);
        assert.equal(mesh('ply_discharge').visible, false);
    } finally {
        disposeBattleFx(scene);
        setPlyEnabled(before);
        assert.equal(scene.getObjectByName('ply_beam'), undefined);
    }
});
