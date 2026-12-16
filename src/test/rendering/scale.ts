import * as THREE from 'three';
import { BatchedMesh } from '../../engine/gfx/batch/BatchedMesh';
import { MeshBatchManager } from '../../engine/gfx/batch/MeshBatchManager';
import { updatePaddedFrustum } from '../../engine/gfx/batch/paddedFrustum';
import { RenderableContainer } from '../../engine/gfx/RenderableContainer';

const output = document.querySelector('pre')!;
const viewport = { width: 1280, height: 720 };
const columns = 128, rows = 96, warmup = 60, samples = 300;
const nextFrame = () => new Promise<number>(resolve => requestAnimationFrame(resolve));
let interrupted = document.hidden;
document.addEventListener('visibilitychange', () => { interrupted ||= document.hidden; });

async function measure() {
    const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector('canvas')! });
    renderer.setSize(viewport.width, viewport.height, false);
    renderer.setClearColor(0x13263c);
    const source = new THREE.Group();
    const geometry = new THREE.BoxGeometry(5, 4, 2);
    const material = new THREE.MeshBasicMaterial({ color: 0x78dfc4 });
    const meshes = Array.from({ length: columns * rows }, (_, i) => {
        const mesh = new BatchedMesh(geometry, material);
        mesh.position.set((i % columns - 63.5) * 9, (Math.floor(i / columns) - 47.5) * 7, 0);
        source.add(mesh);
        return mesh;
    });
    const batches = new MeshBatchManager(new RenderableContainer(source));
    batches.create3DObject();
    const scene = new THREE.Scene();
    scene.add(batches.get3DObject()!);
    const frustum = new THREE.Frustum(), matrix = new THREE.Matrix4();
    const camera = new THREE.OrthographicCamera(-640, 640, 360, -360, 1, 100);
    camera.position.z = 10;
    const results: string[] = [];
    try {
        for (const zoom of [1, 4]) {
            const name = zoom === 1 ? 'Full grid' : 'Pan at 4x zoom';
            output.textContent = [...results, name + ' running…'].join('\n');
            camera.zoom = zoom;
            camera.updateProjectionMatrix();
            const intervals: number[] = [];
            let last = 0, min = Infinity, max = 0, minCalls = Infinity, maxCalls = 0;
            for (let i = 0; i <= warmup + samples; i++) {
                const now = await nextFrame();
                if (interrupted) throw new Error('Tab was hidden. Reload to measure again.');
                if (i > warmup) intervals.push(now - last);
                last = now;
                if (i === warmup + samples) break;
                camera.position.x = zoom === 1 ? 0 : 360 * Math.sin(2 * Math.PI * (i - warmup) / samples);
                camera.updateMatrixWorld();
                updatePaddedFrustum(camera, viewport, 128, frustum, matrix);
                batches.setCullingFrustums(frustum);
                for (let j = 0; j < meshes.length; j++) meshes[j].rotation.z = (j + i) * 0.03;
                source.updateMatrixWorld();
                batches.updateMeshes();
                renderer.render(scene, camera);
                const { calls, triangles } = renderer.info.render;
                const submitted = triangles / 12; // One BoxGeometry has twelve triangles.
                if (renderer.getContext().isContextLost() || !calls || !submitted ||
                    (zoom === 1 ? submitted !== meshes.length : submitted >= meshes.length)) {
                    throw new Error('Unexpected mesh count or lost WebGL context');
                }
                if (i >= warmup) {
                    min = Math.min(min, submitted); max = Math.max(max, submitted);
                    minCalls = Math.min(minCalls, calls); maxCalls = Math.max(maxCalls, calls);
                }
            }
            // Verify that the geometry reached the canvas outside the timing interval.
            const pixels = new Uint8Array(viewport.width * viewport.height * 4);
            renderer.render(scene, camera);
            const gl = renderer.getContext();
            gl.readPixels(0, 0, viewport.width, viewport.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
            if (gl.getError() !== gl.NO_ERROR || !pixels.some((v, i) => i % 4 === 1 && v > 150)) {
                throw new Error('Pixel check failed');
            }
            intervals.sort((a, b) => a - b);
            const fps = samples * 1000 / intervals.reduce((sum, v) => sum + v, 0);
            const p95 = intervals[Math.ceil(samples * 0.95) - 1];
            results.push(`${name} · ${min}–${max} submitted · ${minCalls}–${maxCalls} draws · ${fps.toFixed(1)} fps · p95 ${p95.toFixed(1)} ms`);
        }
        output.textContent = results.join('\n') + '\nComplete · 60 warm-up + 300 measured intervals per view · 1280 × 720';
    } finally {
        batches.dispose(); geometry.dispose(); material.dispose(); renderer.dispose();
    }
}
measure().catch(error => { output.textContent = String(error); });
