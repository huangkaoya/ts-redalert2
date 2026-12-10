class TileSetImpl<Entry = unknown> {
  fileName: string;
  setName: string;
  tilesInSet: number;
  entries: Entry[];

  constructor(fileName: string, setName: string, tilesInSet: number) {
    ((this.fileName = fileName), (this.setName = setName), (this.tilesInSet = tilesInSet), (this.entries = []));
  }
}

export const TileSet: typeof TileSetImpl = TileSetImpl;
export type TileSet<Entry = unknown> = TileSetImpl<Entry>;
