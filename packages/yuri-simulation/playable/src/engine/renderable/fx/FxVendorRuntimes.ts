/**
 * Shared typed vendor surfaces for MeshLine / SPE particle effects.
 * Replaces per-file MeshLine/SPE vendor bridges (F5b).
 * THREE facades stay local per N6 (one ThreeRuntime entry per effect file).
 */
import * as MeshLineModule from '../../../runtime/three-meshline';
import type { LineFxDashMaterial, MeshLineRuntime } from './LineFxTypes';
import type { ParticleRuntime, PositionedParticleEmitter } from './ParticleFxTypes';

/** three-meshline ESM module typed as the shared MeshLineRuntime contract. */
export const MeshLineVendor = MeshLineModule as unknown as MeshLineRuntime;

/** Dash-material MeshLine surface used by DetectionLine / RallyPoint. */
export const MeshLineDashVendor = MeshLineModule as unknown as MeshLineRuntime<LineFxDashMaterial>;

/** SPE global typed as the shared particle Group/Emitter runtime. */
export const ParticleVendor = SPE as unknown as ParticleRuntime;

/** SPE with positioned emitters (smoke FX). */
export const PositionedParticleVendor = SPE as unknown as ParticleRuntime<PositionedParticleEmitter>;
