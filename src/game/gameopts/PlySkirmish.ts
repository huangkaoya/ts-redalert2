import type { GameOpts } from './GameOpts';
import { OBS_COUNTRY_ID } from './constants';

// Only replay options can carry this flag. The network options codec stays unchanged.
type LocalOptions = GameOpts & { plyWaterRule?: 1; ranked?: boolean; campaignId?: string };

export function isPlySkirmish(gameId: string, options: LocalOptions): boolean {
    // SkirmishScreen starts local battles with ID '0' and a single human commander.
    return gameId === '0' && options.humanPlayers.length === 1 &&
        options.humanPlayers[0].countryId !== OBS_COUNTRY_ID &&
        !options.ranked && !options.campaignId && !/^campaign[\\/]/i.test(options.mapName);
}

/** Run once before starting units and passability graphs are built. */
export function applyPlyWater(
    terrain: { enablePlyWater(): boolean },
    gameId: string, options: LocalOptions, commander: string | undefined,
    singlePlayer: boolean, pixelArt: boolean,
): boolean {
    if (!singlePlayer || !isPlySkirmish(gameId, options)) return false;
    if (commander !== undefined) {
        return pixelArt && !!commander && options.humanPlayers[0].name === commander && terrain.enablePlyWater();
    }
    // ReplayScreen has no commander. Never infer recorded rules from today's graphics setting.
    if (options.plyWaterRule !== 1) return false;
    if (!terrain.enablePlyWater()) throw new Error('The recorded ford rule cannot be applied to this map');
    return true;
}
