import { pad } from '../../util/string';
import { TileSetEntry } from './TileSetEntry';
import { TileSet } from './TileSet';
import { TileSetAnim } from './TileSetAnim';
import type { TmpFile } from '../../data/TmpFile';

export type HighBridgeHeadTypeValue=0|1|2|3|4|5;
export enum HighBridgeHeadType { TopLeft, BottomRight, TopRight, BottomLeft, MiddleTlBr, MiddleTrBl }
interface TheaterIniSection { name:string; getNumber(name:string):number; getString(name:string):string; }
interface TheaterIni { getOrderedSections():TheaterIniSection[]; getSection(name:string):TheaterIniSection|undefined; }
type TileFile=TmpFile;
type TheaterTileAnimation = TileSetAnim;
interface TheaterTileSet extends TileSet<TheaterTileEntry> {}
interface TheaterTileEntry extends TileSetEntry<TheaterTileSet, TileFile, TheaterTileAnimation> {}
const bridgeHeadNamesByType=new Map<HighBridgeHeadTypeValue,string[]>().set(HighBridgeHeadType.TopLeft,['BridgeTopLeft1','BridgeTopLeft2']).set(HighBridgeHeadType.BottomRight,['BridgeBottomRight1','BridgeBottomRight2']).set(HighBridgeHeadType.TopRight,['BridgeTopRight1','BridgeTopRight2']).set(HighBridgeHeadType.BottomLeft,['BridgeBottomLeft1','BridgeBottomLeft2']).set(HighBridgeHeadType.MiddleTlBr,['BridgeMiddle1']).set(HighBridgeHeadType.MiddleTrBl,['BridgeMiddle2']);
let __export_TileSets:typeof r;
class r {
  theaterIni:TheaterIni;
  tileSets:TheaterTileSet[];
  orderedEntries:TheaterTileEntry[];
  highBridgeSetNums:number[];
  cliffSetNums:number[];

  constructor(theaterIni:TheaterIni){((this.theaterIni=theaterIni),(this.tileSets=[]),(this.orderedEntries=[]),(this.highBridgeSetNums=[this.getGeneralValue('BridgeSet'),this.getGeneralValue('WoodBridgeSet')]),(this.cliffSetNums=[this.getGeneralValue('CliffSet'),this.getGeneralValue('WaterCliffs'),this.getGeneralValue('DestroyableCliffs')]));}
  getTile(tileNum:number):TheaterTileEntry|undefined{return this.orderedEntries[tileNum];}
  getTileImage(tileNum:number,subTile:number,random:(minimum:number,maximum:number)=>number):NonNullable<TileFile['images'][number]> {const entry=this.getTile(tileNum);if(!entry)throw new Error(`TileNum ${tileNum} not found`);const image=entry.getTmpFile(subTile,random)?.images[subTile];if(!image)throw new Error(`SubTile ${subTile} not found`);return image;}
  getSetNum(tileNum:number):number {const entry=this.orderedEntries[tileNum];if(!entry)throw new Error('Invalid tileNum '+tileNum);return this.tileSets.indexOf(entry.owner);}
  getTileNumFromSet(setNum:number,subTile=0):number {let tileNum=0;return(this.tileSets.some((tileSet,index)=>index===setNum?((tileNum+=subTile),true):((tileNum+=tileSet.entries.length),false)),tileNum);}
  getGeneralValue(name:string):number {const section=this.theaterIni.getSection('General');if(!section)throw new Error('Missing [General] section in theather ini');return section.getNumber(name);}
  loadTileData(files:Pick<Map<string,TileFile>,'get'>,extension:string):void {((this.tileSets.length=0),(this.orderedEntries.length=0),this.initTileSets(files,extension),this.initAnimations());}
  readMaxTileNum():number {let setNum=0,tileNum=0;for(;;){const section=this.theaterIni.getSection('TileSet'+pad(setNum,'0000'));if(!section)break;(setNum++,(tileNum+=section.getNumber('TilesInSet')));}return tileNum;}
  initTileSets(files:Pick<Map<string,TileFile>,'get'>,extension:string):void {let setNum=0;for(;;){const section=this.theaterIni.getSection('TileSet'+pad(setNum,'0000'));if(!section)break;setNum++;const tileSet=new TileSet<TheaterTileEntry>(section.getString('FileName'),section.getString('SetName'),section.getNumber('TilesInSet'));this.tileSets.push(tileSet);for(let tileNumber=1;tileNumber<=tileSet.tilesInSet;tileNumber++){const entry=new TileSetEntry<TheaterTileSet, TileFile, TheaterTileAnimation>(tileSet,tileNumber-1),firstLetter='a'.charCodeAt(0);for(let letter=firstLetter-1;letter<='z'.charCodeAt(0);letter++)if(!(letter>=firstLetter&&tileSet.setName==='Bridges')){let fileName=tileSet.fileName+pad(tileNumber,'00');(letter>=firstLetter&&(fileName+=String.fromCharCode(letter)),(fileName+=extension));const file=files.get(fileName);if(!file)break;entry.addFile(file);}((tileSet.entries.push(entry)),this.orderedEntries.push(entry));}}}
  initAnimations():void {const sections=this.theaterIni.getOrderedSections();for(let index=this.tileSets.length;index<sections.length;++index){const section=sections[index],tileSet=this.tileSets.find(value=>value.setName===section.name);if(tileSet)for(let tileNumber=1;tileNumber<=tileSet.tilesInSet;++tileNumber){const tileName='Tile'+pad(tileNumber,'00'),animationName=tileName+'Anim',animationNameValue=section.getString(animationName);animationNameValue?tileSet.entries[tileNumber-1].setAnimation(new TileSetAnim(animationNameValue,section.getNumber(tileName+'AttachesTo'),section.getNumber(tileName+'XOffset'),section.getNumber(tileName+'YOffset'))):console.warn(`Missing anim "${animationName}" for tileset `+tileSet.setName);}}}
  isLAT(setNum:number):boolean{return setNum===this.getGeneralValue('RoughTile')||setNum===this.getGeneralValue('SandTile')||setNum===this.getGeneralValue('GreenTile')||setNum===this.getGeneralValue('PaveTile');}
  isCLAT(setNum:number):boolean{return setNum===this.getGeneralValue('ClearToRoughLat')||setNum===this.getGeneralValue('ClearToSandLat')||setNum===this.getGeneralValue('ClearToGreenLat')||setNum===this.getGeneralValue('ClearToPaveLat');}
  getLAT(setNum:number):number{return setNum===this.getGeneralValue('ClearToRoughLat')?this.getGeneralValue('RoughTile'):setNum===this.getGeneralValue('ClearToSandLat')?this.getGeneralValue('SandTile'):setNum===this.getGeneralValue('ClearToGreenLat')?this.getGeneralValue('GreenTile'):setNum===this.getGeneralValue('ClearToPaveLat')?this.getGeneralValue('PaveTile'):-1;}
  getCLATSet(setNum:number):number{return setNum===this.getGeneralValue('RoughTile')?this.getGeneralValue('ClearToRoughLat'):setNum===this.getGeneralValue('SandTile')?this.getGeneralValue('ClearToSandLat'):setNum===this.getGeneralValue('GreenTile')?this.getGeneralValue('ClearToGreenLat'):setNum===this.getGeneralValue('PaveTile')?this.getGeneralValue('ClearToPaveLat'):-1;}
  canConnectTiles(first:number,second:number):boolean {if(first===second)return false;const green=this.getGeneralValue('GreenTile'),pave=this.getGeneralValue('PaveTile'),miscPave=this.getGeneralValue('MiscPaveTile'),shore=this.getGeneralValue('ShorePieces'),waterBridge=this.getGeneralValue('WaterBridge'),pavedRoads=this.getGeneralValue('PavedRoads'),medians=this.getGeneralValue('Medians');return!((first===green&&second===shore)||(second===green&&first===shore))&&!((first===green&&second===waterBridge)||(second===green&&first===waterBridge))&&!((first===pave&&second===pavedRoads)||(second===pave&&first===pavedRoads))&&!((first===pave&&second===miscPave)||(second===pave&&first===miscPave))&&!((first===pave&&second===medians)||(second===pave&&first===medians));}
  getHighBridgeHeadType(index:number):HighBridgeHeadTypeValue|undefined {for(const [headType,names] of bridgeHeadNamesByType)for(const name of names)if(this.getGeneralValue(name)===index+1)return headType;}
  getOppositeHighBridgeHeadType(headType:HighBridgeHeadTypeValue):HighBridgeHeadTypeValue {switch(headType){case HighBridgeHeadType.TopLeft:return HighBridgeHeadType.BottomRight;case HighBridgeHeadType.TopRight:return HighBridgeHeadType.BottomLeft;case HighBridgeHeadType.BottomLeft:return HighBridgeHeadType.TopRight;case HighBridgeHeadType.BottomRight:return HighBridgeHeadType.TopLeft;case HighBridgeHeadType.MiddleTlBr:case HighBridgeHeadType.MiddleTrBl:throw new Error("Middle bridge heads can't have opposites");default:throw new Error('Unhandled headType '+headType);}}
  isCliffTile(tileNum:number):boolean{return this.cliffSetNums.includes(this.getSetNum(tileNum));}
  isHighBridgeBoundaryTile(tileNum:number):boolean {if(this.highBridgeSetNums.includes(this.getSetNum(tileNum))){const headType=this.getHighBridgeHeadType(this.getTile(tileNum)!.index);return headType!==undefined&&![HighBridgeHeadType.MiddleTlBr,HighBridgeHeadType.MiddleTrBl].includes(headType);}return false;}
  isHighBridgeMiddleTile(tileNum:number):boolean {if(this.highBridgeSetNums.includes(this.getSetNum(tileNum))){const headType=this.getHighBridgeHeadType(this.getTile(tileNum)!.index);return headType!==undefined&&[HighBridgeHeadType.MiddleTlBr,HighBridgeHeadType.MiddleTrBl].includes(headType);}return false;}
}
__export_TileSets=r;
export{__export_TileSets as TileSets};
