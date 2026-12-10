export type CdnManifest = {
  version: number;
  format: string;
  checksums: Record<string, number>;
};
