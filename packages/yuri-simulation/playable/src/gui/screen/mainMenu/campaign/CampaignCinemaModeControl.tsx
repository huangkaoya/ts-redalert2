import React from 'react';
import type { CampaignCinemaMode } from '../../../../game/campaign/CampaignCinemaPreference';
import type { MainMenuStrings } from '../MainMenuScreenTypes';

export interface CampaignCinemaModeChoice {
  initialMode: CampaignCinemaMode;
  onChange(mode: CampaignCinemaMode): void;
}

interface CampaignCinemaModeControlProps extends CampaignCinemaModeChoice {
  strings: MainMenuStrings;
  disabled?: boolean;
}

const options = [
  ['fast', 'GUI:CampaignCinemaFast', '快速（无过场动画）'],
  ['immersive', 'GUI:CampaignCinemaImmersive', '沉浸（有过场动画）'],
] as const;

function text(strings: MainMenuStrings, key: string, fallback: string): string {
  const value = strings.get(key);
  return value === key ? fallback : value;
}

export function CampaignCinemaModeControl({
  initialMode,
  onChange,
  strings,
  disabled,
}: CampaignCinemaModeControlProps): React.ReactElement {
  return (
    <fieldset
      className="campaign-cinema-mode"
      data-testid="campaign-cinema-mode"
      aria-label={text(strings, 'GUI:CampaignCinemaMode', '战役播放模式')}
      disabled={disabled}
    >
      {options.map(([mode, key, fallback]) => (
        <label key={mode}>
          <input
            type="radio"
            name="campaign-cinema-mode"
            value={mode}
            data-testid={`campaign-cinema-mode-${mode}`}
            defaultChecked={initialMode === mode}
            onChange={() => onChange(mode)}
          />
          <span>{text(strings, key, fallback)}</span>
        </label>
      ))}
    </fieldset>
  );
}
