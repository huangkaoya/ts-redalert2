import React from 'react';
import { OBS_COUNTRY_NAME, RANDOM_COUNTRY_NAME } from '../../game/gameopts/constants';
import * as ImageModule from './Image';
import type { ImageComponent } from './ImageContext';

const Image = ImageModule.Image as ImageComponent;
const a = new Map<string, string>()
  .set('Americans', 'usai.pcx')
  .set('French', 'frai.pcx')
  .set('Germans', 'geri.pcx')
  .set('British', 'gbri.pcx')
  .set('Russians', 'rusi.pcx')
  .set('Confederation', 'lati.pcx')
  .set('Africans', 'djbi.pcx')
  .set('Arabs', 'arbi.pcx')
  .set('Alliance', 'japi.pcx')
  .set('YuriCountry', 'yrii.pcx')
  .set(RANDOM_COUNTRY_NAME, 'rani.pcx')
  .set(OBS_COUNTRY_NAME, 'obsi.pcx');

export interface CountryIconProps {
  country: string;
}

let __export_CountryIcon: typeof n;
class n extends React.Component<CountryIconProps> {
  render(): React.ReactElement {
    var e = a.get(this.props.country);
    return React.createElement(
      'div',
      {
        className: 'player-country-icon',
      },
      e &&
        React.createElement(Image, {
          src: e,
        }),
    );
  }
}
__export_CountryIcon = n;
export { __export_CountryIcon as CountryIcon };
