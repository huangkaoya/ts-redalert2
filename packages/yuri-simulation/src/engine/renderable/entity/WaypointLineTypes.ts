export interface WaypointLineVertex {
  enabled: boolean;
  lineHead: boolean;
  position: ThreeVector3Like;
}

export interface WaypointLinePath {
  bgColor: number;
  color: number;
  vertices: WaypointLineVertex[];
  verticesNeedUpdate: boolean;
}

export interface WaypointLineCamera {
  right: number;
  rotation: { x: number; y: number };
  top: number;
}
