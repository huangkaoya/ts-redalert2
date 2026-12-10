import { RACE_CARS, RACE_SKILL_LABEL, raceVehicleLabel } from '../../game/race/RaceCatalog';
import React, { useEffect, useState } from 'react';
import { CountryIcon } from './CountryIcon';
import { getCountryUiText } from './countryUiText';
import { Select } from './Select';
import { Option } from './Option';

export interface CountrySelectProps {
  country: string;
  raceMode?: boolean;
  availableCountries: string[];
  onlyIcon?: boolean;
  disabled?: boolean;
  strings: StringLookup;
  countryUiNames: ReadonlyMap<string, string>;
  countryUiTooltips: ReadonlyMap<string, string>;
  onSelect(country: string): void;
}

let __export_CountrySelect: (props: CountrySelectProps) => React.ReactElement;
__export_CountrySelect = ({
  country: e,
  raceMode,
  availableCountries: t,
  onlyIcon: i,
  disabled: r,
  strings: s,
  countryUiNames: a,
  countryUiTooltips: n,
  onSelect: o,
}) => {
  let [l, c] = useState<string>(() => e);
  useEffect(() => {
    l !== e && c(e);
  }, [e]);
  return React.createElement(
    'div',
    {
      className: 'country-select',
    },
    React.createElement(
      'div',
      {
        className: 'player-country-icon',
        'data-r-tooltip': s.get('STT:HostPictureFlag'),
      },
      React.createElement(CountryIcon, {
        country: l,
      }),
    ),
    i
      ? null
      : React.createElement(
          Select<string>,
          {
            className: 'player-country-select',
            tooltip: s.get('STT:HostComboCountry'),
            initialValue: l,
            disabled: r,
            onSelect: (e) => {
              (c(e), o(e));
            },
          },
          (r ? [l] : t).map((e) => {
            var t = getCountryUiText(s, e, a.get(e)),
              i = n.has(e) ? s.get(n.get(e)!) : void 0;
            const car = raceMode ? RACE_CARS.find(spec => spec.countryName === e) : undefined;
            if (car) { t += ' · ' + raceVehicleLabel(car.vehicleName, s); i = `${t} / ${RACE_SKILL_LABEL[car.skill]}`; }
            return React.createElement(Option<string>, {
              key: e,
              value: e,
              label: t,
              tooltip: i,
            });
          }),
        ),
  );
};
export { __export_CountrySelect as CountrySelect };
