import * as __dep0 from '../../../component/List';
import * as __dep1 from 'react';
import * as __dep2 from '../../../../util/string';
import type { MusicJukeboxProps } from './MusicJukeboxTypes';

let __export_MusicJukebox;
const ReactRuntime = __dep1 as typeof __dep1 & { default: typeof __dep1 };

__export_MusicJukebox = ({ music: t, strings: i }: MusicJukeboxProps): __dep1.ReactElement => {
  const [r, s] = __dep1.useState(() => t.getCurrentPlaylistItem());
  return ReactRuntime.default.createElement(
    'div',
    {
      className: 'music-jukebox',
    },
    ReactRuntime.default.createElement(
      'div',
      {
        className: 'jukebox-content',
      },
      ReactRuntime.default.createElement(
        'div',
        {
          className: 'controls',
        },
        ReactRuntime.default.createElement(
          'div',
          null,
          ReactRuntime.default.createElement(
            'label',
            null,
            ReactRuntime.default.createElement('input', {
              type: 'checkbox',
              defaultChecked: t.getShuffleMode(),
              onChange: (event: __dep1.ChangeEvent<HTMLInputElement>) => t.setShuffleMode(event.target.checked),
            }),
            i.get('GUI:Shuffle'),
          ),
        ),
        ReactRuntime.default.createElement(
          'div',
          null,
          ReactRuntime.default.createElement(
            'label',
            null,
            ReactRuntime.default.createElement('input', {
              type: 'checkbox',
              defaultChecked: t.getRepeatMode(),
              onChange: (event: __dep1.ChangeEvent<HTMLInputElement>) => t.setRepeatMode(event.target.checked),
            }),
            i.get('GUI:Repeat'),
          ),
        ),
      ),
      ReactRuntime.default.createElement(
        __dep0.List,
        {
          className: 'playlist',
        },
        t.getPlaylist().map((e, t) =>
          ReactRuntime.default.createElement(
            __dep0.ListItem,
            {
              key: e.name,
              selected: e === r,
              onClick: () => s(e),
            },
            __dep2.pad(t + 1, '00'),
            ' - ',
            i.get(e.name),
          ),
        ),
      ),
    ),
    ReactRuntime.default.createElement(
      'div',
      {
        className: 'jukebox-footer',
      },
      ReactRuntime.default.createElement(
        'button',
        {
          className: 'dialog-button',
          onClick: () => r && t.selectPlaylistItem(r),
        },
        i.get('GUI:Play'),
      ),
      ReactRuntime.default.createElement(
        'button',
        {
          className: 'dialog-button',
          onClick: () => t.stopPlaying(),
        },
        i.get('GUI:Stop'),
      ),
    ),
  );
};
export { __export_MusicJukebox as MusicJukebox };
