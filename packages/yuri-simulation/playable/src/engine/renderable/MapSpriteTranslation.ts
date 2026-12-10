import * as CoordsModule from '../../game/Coords';
import * as IsoCoordsModule from '../IsoCoords';

const Coords = CoordsModule.Coords as { tileToWorld(rx: number, ry: number): Point2 };
const IsoCoords = IsoCoordsModule.IsoCoords as { worldToScreen(x: number, y: number): Point2; screenToWorld(x: number, y: number): Point2 };

let __export_MapSpriteTranslation: typeof i;
class i {
  rx: number;
  ry: number;
  constructor(rx: number, ry: number) { ((this.rx = rx), (this.ry = ry)); }
  compute(): { spriteOffset: ThreeVector2Like; anchorPointWorld: Point2 } {
    let worldPoint = Coords.tileToWorld(this.rx, this.ry);
    let screenPoint = IsoCoords.worldToScreen(worldPoint.x, worldPoint.y);
    let origin = IsoCoords.worldToScreen(0, 0);
    const spriteOffset = new THREE.Vector2(origin.x - screenPoint.x, origin.y - screenPoint.y);
    const fractionalY = spriteOffset.y - Math.floor(spriteOffset.y);
    return (0 != fractionalY && ((spriteOffset.y -= fractionalY), (origin = { x: origin.x - spriteOffset.x, y: origin.y - spriteOffset.y }), (worldPoint = IsoCoords.screenToWorld(origin.x, origin.y))), { spriteOffset, anchorPointWorld: worldPoint });
  }
}
__export_MapSpriteTranslation = i;
export { __export_MapSpriteTranslation as MapSpriteTranslation };
