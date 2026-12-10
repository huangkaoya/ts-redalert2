import { VxlFile } from '../../../../data/VxlFile';
import { HvaFile } from '../../../../data/HvaFile';
import type { ArchiveLeaseGroup } from '../../../../data/vfs/Archive';
import { ObjectType } from '../../../../engine/type/ObjectType';
import { memoryCompressionResourceBudget, type MemoryResourceBudget, type MemoryResourceLease } from '../../../../util/MemoryResourceBudget';

interface RaceResourceVfs {
  fileExists(name: string): boolean;
  ensureFiles(names: Iterable<string>): Promise<ArchiveLeaseGroup>;
}

interface RaceResourceArt {
  getObject(name: string, type: ObjectType): { imageName: string };
}

export interface RaceResourcePreparation {
  readonly cars: ReadonlyArray<{ vehicleName: string }>;
  readonly art: RaceResourceArt;
  readonly vfs: RaceResourceVfs;
  /** The current entry owns cancellation, including a terminal connection close. */
  readonly throwIfCancelled: () => void;
  readonly budget?: MemoryResourceBudget;
}

/** Race keeps its voxel spans for its own meshes and later explosion fragments. */
export class RaceResourceScope {
  readonly voxels = new Map<string, VxlFile>();
  readonly voxelAnims = new Map<string, HvaFile>();
  private source?: ArchiveLeaseGroup;
  private readonly allocations: Array<{ key: object; lease: MemoryResourceLease }> = [];
  private disposed = false;

  private constructor(readonly memoryBudget: MemoryResourceBudget) {}

  static async prepare(options: RaceResourcePreparation): Promise<RaceResourceScope> {
    options.throwIfCancelled();
    const scope = new RaceResourceScope(options.budget ?? memoryCompressionResourceBudget);
    const requiredVoxels = new Set<string>();
    const files = new Set<string>();
    for (const vehicle of new Set(options.cars.map(car => car.vehicleName))) {
      const image = options.art.getObject(vehicle, ObjectType.Vehicle).imageName.toLowerCase();
      for (const suffix of ['', 'tur', 'barl']) {
        const name = image + suffix;
        const vxl = name + '.vxl';
        if (suffix === 'barl' && !options.vfs.fileExists(vxl)) continue;
        files.add(vxl);
        if (suffix !== 'barl') requiredVoxels.add(vxl);
        const hva = name + '.hva';
        if (options.vfs.fileExists(hva)) files.add(hva);
      }
    }
    try {
      // VFS reserves the entire raw group atomically and preserves mod priority.
      scope.source = await options.vfs.ensureFiles(files);
      options.throwIfCancelled();
      for (const name of files) {
        options.throwIfCancelled();
        const file = scope.source.files.get(name);
        if (!file) throw new Error(`Race resource group did not return "${name}"`);
        const voxel = name.endsWith('.vxl');
        // Logical allocation estimates, not a measured native/JS heap cap.
        // Unlike ordinary RTS preparation, retain all decoded spans for debris.
        const bytes = file.stream.byteLength * (voxel ? 32 : 4);
        const reservation = scope.memoryBudget.reserveNow(bytes, { label: `Race ${name}`, stage: 'decode' });
        const key = {};
        try {
          if (voxel) {
            const parsed = new VxlFile(file);
            if (requiredVoxels.has(name) && !parsed.voxelCount)
              throw new Error(`Race VXL missing or empty: ${name}`);
            scope.voxels.set(name, parsed);
          } else scope.voxelAnims.set(name, new HvaFile(file));
          const lease = reservation.commit(key, () => {
            scope.voxels.delete(name);
            scope.voxelAnims.delete(name);
          });
          scope.allocations.push({ key, lease });
        } finally { reservation.release(); }
      }
      options.throwIfCancelled();
      return scope;
    } catch (error) {
      try { scope.dispose(); }
      catch (cleanup) { throw new AggregateError([error, cleanup], 'Race resource preparation and cleanup failed', { cause: error }); }
      throw error;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    const failures: unknown[] = [];
    for (const { key, lease } of this.allocations.splice(0)) {
      try { lease.release(); this.memoryBudget.remove(key); }
      catch (error) { failures.push(error); }
    }
    this.voxels.clear(); this.voxelAnims.clear();
    const source = this.source; this.source = undefined;
    try { source?.release(); } catch (error) { failures.push(error); }
    if (failures.length) throw new AggregateError(failures, 'Race resource cleanup failed');
  }
}
