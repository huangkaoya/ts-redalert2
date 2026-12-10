import { ChannelType } from '../../../engine/sound/ChannelType';
import type { SoundAudioSystem, WavFileLike } from '../../../engine/sound/Sound';
import { pad } from '../../../util/string';

export type TauntAudioSystem = Pick<SoundAudioSystem, 'playWavFile'>;

export interface TauntStorage {
  get(fileName: string): Promise<WavFileLike | undefined>;
}

export interface TauntPlayer {
  country: { name: string };
}

const tauntPrefixByCountry = new Map<string, string>()
  .set('Americans', 'am')
  .set('French', 'fr')
  .set('Germans', 'ge')
  .set('British', 'br')
  .set('Russians', 'ru')
  .set('Confederation', 'cu')
  .set('Africans', 'li')
  .set('Arabs', 'ir')
  .set('Alliance', 'ko');

let __export_TauntPlayback: typeof a;
class a {
  audioSystem: TauntAudioSystem;
  taunts: TauntStorage;

  constructor(audioSystem: TauntAudioSystem, taunts: TauntStorage) {
    ((this.audioSystem = audioSystem), (this.taunts = taunts));
  }

  async playTaunt(player: TauntPlayer, tauntNumber: number): Promise<void> {
    const fileName = this.getTauntFileName(player.country.name, tauntNumber);
    const file = await this.taunts.get(fileName);
    file ? this.audioSystem.playWavFile(file, ChannelType.Voice) : console.warn(`Taunt file "${fileName}" not found.`);
  }

  getTauntFileName(countryName: string, tauntNumber: number): string {
    return `tau${tauntPrefixByCountry.get(countryName)}${pad(tauntNumber, '00')}.wav`;
  }
}
__export_TauntPlayback = a;
export { __export_TauntPlayback as TauntPlayback };
