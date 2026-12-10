import * as __dep0 from 'react';
import * as __dep1 from '../../../component/Slider';
import * as __dep2 from '../../../../engine/sound/ChannelType';
import * as __dep3 from './MusicJukebox';
import type { Mixer } from '../../../../engine/sound/Mixer';
import type { MusicJukeboxMusic } from './MusicJukeboxTypes';

let __export_SoundOpts;

interface SoundOptsProps {
  strings: StringLookup;
  music?: MusicJukeboxMusic;
  mixer: InstanceType<typeof Mixer>;
}

const channelLabels = new Map<__dep2.ChannelType, string>([
  [__dep2.ChannelType.Master, 'GUI:MasterVolume'],
  [__dep2.ChannelType.Music, 'GUI:MusicVolume'],
  [__dep2.ChannelType.Effect, 'GUI:SFXVolume'],
  [__dep2.ChannelType.Voice, 'GUI:VoiceVolume'],
  [__dep2.ChannelType.Ambient, 'GUI:AmbientVolume'],
  [__dep2.ChannelType.Ui, 'GUI:UIVolume'],
  [__dep2.ChannelType.CreditTicks, 'GUI:CreditsVolume'],
]);

__export_SoundOpts = ({ strings: i, music: e, mixer: r }: SoundOptsProps): __dep0.ReactElement =>
  __dep0.createElement(
      'div',
      {
        className: 'opts sound-opts',
      },
      __dep0.createElement(
        'div',
        {
          className: 'sound-sliders',
        },
        [...channelLabels].map(([t, e]) =>
          __dep0.createElement(
            'div',
            {
              className: 'slider-item',
              key: t,
            },
            __dep0.createElement(
              'span',
              {
                className: 'label',
              },
              i.get(e),
            ),
            __dep0.createElement(__dep1.Slider, {
              min: 0,
              max: 10,
              value: '' + 10 * r.getVolume(t),
              onChange: (event: __dep0.ChangeEvent<HTMLInputElement>) => r.setVolume(t, Number(event.target.value) / 10),
            }),
          ),
        ),
      ),
      e &&
        __dep0.createElement(__dep3.MusicJukebox, {
          music: e,
          strings: i,
        }),
    );
export { __export_SoundOpts as SoundOpts };
