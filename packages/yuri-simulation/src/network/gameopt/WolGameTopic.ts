export interface WolGameTopic {
  description: string;
  modHash: number;
  modName?: string;
  aiPlayers: number;
  maxPlayers: number;
  observers: number;
  observable: boolean;
  mapName: string;
}
