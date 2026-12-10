import type { MapFile } from '../data/MapFile';

export type MapSupportMap = MapFile;

export interface MapSupportStrings {
  get(key: string, ...args: unknown[]): string;
}

/** Stable, translation-independent identifier for why a map was rejected. The
 * localized message cannot be used for grouping: it differs per language and its
 * interpolated parameters would split one cause into an issue per map. */
export type MapSupportRejectionCode =
  | 'ini-format'
  | 'special-mission-player'
  | 'starting-locations'
  | 'theater'
  | 'tile-set'
  | 'overlay-id'
  | 'weapon-section-missing'
  | 'weapon-refs-missing'
  | 'projectile-missing'
  | 'warhead-missing'
  | 'base-or-harvester-unit'
  | 'mirage-terrain'
  | 'crew-or-disguise-infantry'
  | 'crate-overlay'
  | 'undeploys-into'
  | 'spawns'
  | 'deploys-into';

export type MapSupportRejection = {
  code: MapSupportRejectionCode;
  /** Localized text shown to the player. */
  message: string;
  /** The offending value: theater name, unit name, overlay id, and so on. */
  detail?: string | number;
};
