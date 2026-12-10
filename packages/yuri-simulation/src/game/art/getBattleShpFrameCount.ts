import { FileNotFoundError } from '../../data/vfs/FileNotFoundError';

export interface BattleShpFiles {
  getFileBlobWithRfs(name: string): Promise<Blob>;
}

/** Read frame metadata without requiring the image to be resident in the renderer. */
export async function getBattleShpFrameCount(files: BattleShpFiles, imageName: string): Promise<number | undefined> {
  const name = `${imageName.toLowerCase()}.shp`;
  try {
    const image = await files.getFileBlobWithRfs(name);
    const header = new DataView(await image.slice(0, 8).arrayBuffer());
    if (header.byteLength !== 8 || header.getUint16(0, true) !== 0) throw new Error(`Invalid SHP header in ${name}`);
    return header.getUint16(6, true);
  } catch (error) {
    if (error instanceof FileNotFoundError) return undefined;
    throw error;
  }
}
