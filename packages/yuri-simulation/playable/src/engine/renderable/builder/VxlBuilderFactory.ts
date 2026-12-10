import { VxlBatchedBuilder } from './VxlBatchedBuilder';
import { VxlNonBatchedBuilder } from './VxlNonBatchedBuilder';
import type { Palette } from '../../../data/Palette';
import type { VxlFile } from '../../../data/VxlFile';
import type { HvaFile } from '../../../data/HvaFile';
import type { VxlCamera, VxlGeometryPool } from './VxlBuilderTypes';

export type VxlBuilderResult = VxlBatchedBuilder | VxlNonBatchedBuilder;

let __export_VxlBuilderFactory: typeof i;
class i<Pool = VxlGeometryPool, Camera = VxlCamera> {
  vxlGeometryPool: Pool;
  useBatching: boolean;
  camera: Camera;
  constructor(pool: Pool, useBatching: boolean, camera: Camera) {
    ((this.vxlGeometryPool = pool), (this.useBatching = useBatching), (this.camera = camera));
  }
  create(vxlFile: VxlFile, hvaFile: HvaFile | undefined, palettes: Palette[], palette: Palette): VxlBuilderResult {
    const pool = this.vxlGeometryPool as VxlGeometryPool;
    const camera = this.camera as VxlCamera;
    return this.useBatching
      ? new VxlBatchedBuilder(vxlFile, hvaFile, palettes, palette, pool, camera)
      : new VxlNonBatchedBuilder(vxlFile, hvaFile, palette, pool, camera);
  }
}
__export_VxlBuilderFactory = i;
export { __export_VxlBuilderFactory as VxlBuilderFactory };
