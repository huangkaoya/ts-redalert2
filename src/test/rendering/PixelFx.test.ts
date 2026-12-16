import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ZoneType } from '../../game/gameobject/unit/ZoneType';
import { LandType } from '../../game/type/LandType';
import { SpeedType } from '../../game/type/SpeedType';
import { RenderableContainer } from '../../engine/gfx/RenderableContainer';
import { plyEnabled, setPlyEnabled } from '../../engine/ply2d/config';
import { registerRotorFx, registerVehicleFx, updateBattleFx, disposeBattleFx, type Explored } from '../../engine/ply2d/BattleFx';
import { registerApocMissile } from '../../engine/ply2d/ApocMissile';
import { FlakEvents, isPlyFlak } from '../../engine/ply2d/Flak';
import { prepareWaterDepth } from '../../engine/ply2d/WaterDepth';

function withScene(run: (scene: THREE.Scene, update: (time: number, explored?: Explored) => void) => void) {
    const original = plyEnabled;
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera();
    try {
        setPlyEnabled(true);
        run(scene, (time, explored) => {
            scene.updateMatrixWorld();
            updateBattleFx(scene, camera, time, explored);
        });
    } finally {
        disposeBattleFx(scene);
        setPlyEnabled(original);
        assert.equal(scene.userData.plyFlashes, undefined);
        assert.equal(scene.userData.plyContacts, undefined);
        assert.ok(!scene.children.some(node => node instanceof THREE.Mesh));
    }
}

function groundUnit() {
    return {
        id: 1, name: 'HTNK', rules: { speedType: SpeedType.Track }, art: {},
        tile: { rx: 0, ry: 0, z: 0, landType: LandType.Clear, onBridgeLandType: undefined },
        zone: ZoneType.Ground, direction: 0, isMoving: true, isDestroyed: false, onBridge: false,
    };
}
const hull = { getLocalBoundingBox: () => new THREE.Box3(new THREE.Vector3(-48, -72, 0), new THREE.Vector3(48, 72, 48)) };

test('classic mode adds no pixel effects, extra geometry or unit flags', () => {
    withScene((scene, update) => {
        setPlyEnabled(false);
        const unit = groundUnit();
        const root = new THREE.Object3D();
        scene.add(root);
        registerVehicleFx(root, unit, hull);
        assert.equal(registerRotorFx(root, { ...unit, name: 'SHAD' }), false);
        assert.equal(isPlyFlak(shell()), false);
        assert.equal(registerApocMissile(root, rocket()), false);
        update(50);
        assert.deepEqual(root.userData, {});
        assert.deepEqual(scene.userData, {});
        assert.equal(scene.children.length, 1);
    });
});

test('unexplored ground cannot reveal a vehicle or rotor through nearby grass', () => {
    withScene((scene, update) => {
        scene.position.set(-1, 0, -1);
        const tank = new THREE.Object3D();
        const rotor = new THREE.Object3D();
        tank.position.set(256, 0, 256);
        rotor.position.set(256, 500, 256);
        scene.add(tank, rotor);
        registerVehicleFx(tank, groundUnit(), hull);
        registerRotorFx(rotor, { ...groundUnit(), name: 'SHAD', zone: ZoneType.Air });
        update(0, x => x < 256);
        assert.equal(scene.userData.plyContacts.length, 0);
        update(50, (x, y, z) => x === 256 && y === 0 && z === 256);
        assert.equal(scene.userData.plyContacts.length, 2);
        update(100, () => false);
        assert.equal(scene.userData.plyContacts.length, 0);
    });
});

test('vehicle travel drives tracks, pressure, rolling and draft without changing the unit', () => {
    withScene((scene, update) => {
        const unit = groundUnit();
        const wet = { ...unit.tile, rx: 1, landType: LandType.Water };
        prepareWaterDepth([unit.tile, wet]);
        const root = new THREE.Object3D();
        scene.position.set(-1, 0, -1);
        scene.add(root);
        let distance = 0;
        registerVehicleFx(root, unit, { ...hull, advanceRoller: d => distance += d });
        update(0);
        root.position.z = -48;
        update(16);
        assert.ok(distance > 0);
        assert.equal(distance, root.userData.plyTreadPhase);
        assert.equal(scene.userData.plyContacts[0].z, -48);
        const trails = scene.getObjectByName('ply_trails') as THREE.Mesh;
        assert.ok(trails.geometry.drawRange.count > 6);
        unit.tile = wet;
        update(207);
        assert.ok(root.userData.plyWade.sink > 0);
        assert.equal(scene.userData.plyContacts[0].water, true);
        assert.equal(unit.zone, ZoneType.Ground);
        unit.onBridge = true;
        update(223);
        assert.equal(root.userData.plyWade.sink, 0);
        assert.equal(scene.userData.plyContacts.length, 0);
        unit.onBridge = false;
        root.visible = false;
        update(7550);
        assert.equal(trails.visible, false);
    });
});

test('only low, visible helicopters create downwash, and delayed explosions flash exactly once', () => {
    withScene((scene, update) => {
        const chopper = { ...groundUnit(), name: 'SHAD', zone: ZoneType.Air };
        const root = new THREE.Object3D();
        const explosion = new THREE.Object3D();
        explosion.name = 'anim_S_BANG48';
        const sprite = new THREE.Object3D();
        sprite.visible = false;
        explosion.add(new THREE.Group().add(sprite));
        scene.add(root, explosion);
        assert.equal(registerRotorFx(root, { ...chopper, name: 'ORCA' }), false);
        assert.equal(registerRotorFx(root, chopper), true);
        root.position.y = 500;
        update(10);
        assert.equal(scene.userData.plyContacts[0].kind, 'rotor');
        assert.equal(scene.userData.plyFlashes.length, 0);
        root.position.y = 1100;
        sprite.visible = true;
        update(60);
        assert.equal(scene.userData.plyContacts.length, 0);
        assert.equal(scene.userData.plyFlashes.length, 1);
        update(700);
        assert.equal(scene.userData.plyFlashes.length, 0);
    });
});

function shell() {
    return {
        rules: { name: 'FlakProj' }, fromObject: { name: 'NAFLAK' },
        fromWeapon: { rules: { name: 'FlakWeapon' }, warhead: {} },
        position: { worldPosition: { x: 16, y: 100, z: 0 } },
    };
}

test('flak pairs the visible muzzle with its own scattered hit and retires the smoke', () => {
    withScene((scene, update) => {
        const container = new RenderableContainer(scene);
        const events = new FlakEvents({
            addEffect(shot) { shot.setContainer(container); container.add(shot); },
        }, () => true, p => p.x >= 0);
        const source = shell();
        const hit = { target: source.fromWeapon.warhead, position: { x: 250, y: 340, z: 0 }, explodeAnim: 'SMKPUFF' };
        events.spawn(source);
        source.position.worldPosition.x = 40;
        assert.equal(events.detonate({ ...hit, target: {} }), false);
        assert.equal(events.detonate(hit), true);
        assert.equal(events.detonate(hit), false);
        container.update(10);
        update(10);
        const clouds = scene.getObjectByName('ply_flak_clouds') as THREE.Mesh;
        assert.ok(clouds.visible);
        assert.deepEqual(scene.userData.plyFlashes.map(p => p.x), [16, 250]);
        container.update(810);
        update(810);
        assert.equal(clouds.visible, false);
        assert.equal(container.getChildren().length, 0);
        source.position.worldPosition.x = -100;
        events.spawn(source);
        assert.equal(events.detonate({ ...hit, explodeAnim: 'IRONFX' }), false);
        assert.equal(container.getChildren().length, 0);
    });
});

function rocket() {
    return {
        fromObject: { name: 'APOC' }, fromWeapon: { rules: { name: 'MammothTusk' }, lateralMuzzleMult: 1 },
        rules: { name: 'AAHeatSeeker' }, isDestroyed: false, state: 0, direction: 0,
        velocity: { x: 0, y: 48, z: 0 }, position: { worldPosition: { x: 0, y: 0, z: 0 } },
        initialSelfPosition: { x: 0, y: 0, z: 0 }, lastTargetLockPosition: { x: 0, y: 256, z: 0 },
    };
}

test('twin AA rockets separate at launch and expire without overriding other launchers', () => {
    withScene((scene, update) => {
        const left = rocket(), right = rocket();
        left.fromWeapon.lateralMuzzleMult = -1;
        const a = new THREE.Object3D(), b = new THREE.Object3D();
        scene.add(a, b);
        assert.equal(registerApocMissile(a, { ...left, fromObject: { name: 'IFV' } }), false);
        assert.equal(registerApocMissile(a, left), true);
        assert.equal(registerApocMissile(b, right), true);
        update(10);
        const flashes = scene.userData.plyFlashes;
        assert.ok(flashes.some(f => f.x < 0) && flashes.some(f => f.x > 0));
        const trails = scene.getObjectByName('ply_trails') as THREE.Mesh;
        assert.ok(trails.geometry.drawRange.count >= 8 * 2 * 6);
        a.position.y = b.position.y = 180;
        update(105);
        scene.remove(a, b);
        left.isDestroyed = right.isDestroyed = true;
        left.state = right.state = 2;
        left.position.worldPosition.y = right.position.worldPosition.y = 256;
        update(155);
        assert.ok(flashes.some(f => f.y === 256 && f.x === 0));
        update(1200);
        assert.equal(trails.visible, false);
        assert.equal(flashes.length, 0);
    });
});
