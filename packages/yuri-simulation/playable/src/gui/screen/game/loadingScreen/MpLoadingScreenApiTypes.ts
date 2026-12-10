export interface MpLoadingScreenLoadInfo {
  loadPercent: number;
  name: string;
  status: number;
}

export interface MpLoadInfoParser {
  parse(loadInfo: unknown): MpLoadingScreenLoadInfo[];
}

export interface MpLoadingScreenConnection {
  isOpen(): boolean;
  onLoadInfo: {
    subscribe(listener: (loadInfo: unknown) => void): void;
    unsubscribe(listener: (loadInfo: unknown) => void): void;
  };
  requestLoadInfo(): void;
  sendLoadedPercent(loadPercent: number): void;
}
