import React from 'react';
import { PlayerConnectionStatus } from '../../../../network/gamestate/PlayerConnectionStatus';
import { NO_TEAM_ID, OBS_COUNTRY_NAME } from '../../../../game/gameopts/constants';
import { formatTeamId } from '../../../component/TeamSelect';
import { CountryIcon } from '../../../component/CountryIcon';
import { getCountryUiText, hasCountryTextLabel } from '../../../component/countryUiText';
import { DownloadInProgress } from '../../../component/DownloadInProgress';
import { formatDisplayNickname } from '../../../../util/nicknameCodec';
import { LoadingPlayerRank } from './LoadingPlayerRank';
import type { LoadingScreenHtmlProps, LoadingScreenPlayerInfo } from './LoadingScreenWrapper';

// Retail loading text labels, keyed by the country ID rather than player slot.
const stockLoadingText = new Map<string, readonly [specialName: string, brief: string]>([
  ['Americans', ['Name:Para', 'LoadBrief:USA']],
  ['French', ['Name:GTGCAN', 'LoadBrief:French']],
  ['Germans', ['Name:TNKD', 'LoadBrief:Germans']],
  ['British', ['Name:SNIPE', 'LoadBrief:British']],
  ['Russians', ['Name:TTNK', 'LoadBrief:Russia']],
  ['Confederation', ['Name:TERROR', 'LoadBrief:Cuba']],
  ['Africans', ['Name:DTRUCK', 'LoadBrief:Lybia']],
  ['Arabs', ['Name:DESO', 'LoadBrief:Iraq']],
  ['Alliance', ['Name:BEAGLE', 'LoadBrief:Korea']],
  ['YuriCountry', ['Name:YURI', 'LoadBrief:YuriCountry']],
]);

const werhdSpecialName = new Map([['Confederation', 'Name:PLA']]);

// Country art is optional and must never interrupt game loading.
class OptionalCountryImage extends React.Component<{ country: string }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  render(): React.ReactElement | null {
    return this.state.failed ? null : React.createElement(CountryIcon, { country: this.props.country });
  }
}

const alliedLoadingCountries = new Set(['Americans', 'French', 'Germans', 'British', 'Alliance']);
const sovietLoadingCountries = new Set(['Russians', 'Confederation', 'Africans', 'Arabs']);

export class LoadingScreen extends React.Component<LoadingScreenHtmlProps> {
  render(): React.ReactElement {
    const playerInfos = this.props.playerInfos;
    const countryName = this.props.countryName;
    const color = this.props.color;
    const strings = this.props.strings;
    const authored = this.props.countryLoadingText;
    const defaults = stockLoadingText.get(countryName);
    const defaultSpecialName = (this.props.useStockCountryText ? undefined : werhdSpecialName.get(countryName))
      ?? defaults?.[0];
    const specialUnitName = hasCountryTextLabel(strings, authored?.specialName) ? authored.specialName : defaultSpecialName;
    const briefingText = hasCountryTextLabel(strings, authored?.brief) ? authored.brief : defaults?.[1];
    const countryHeading = hasCountryTextLabel(strings, authored?.name)
      ? strings.get(authored.name)
      : getCountryUiText(strings, countryName, this.props.countryUiNames.get(countryName));
    return React.createElement(
      'div',
      {
        className: 'loading-screen',
        style: this.getStyle(this.props.bgImageSrc),
      },
      specialUnitName
        ? React.createElement(
            'div',
            {
              className: 'special-unit-name',
            },
            strings.get(specialUnitName),
          )
        : null,
      briefingText
        ? React.createElement(
            'div',
            {
              className: 'briefing-text',
              style: {
                color,
              },
            },
            strings.get(briefingText),
          )
        : null,
      React.createElement(
        'div',
        {
          className: 'loading-text',
          style: {
            color,
          },
        },
        this.props.resourcesDownloading
          ? React.createElement(DownloadInProgress, { strings })
          : strings.get('GUI:LoadingEx'),
      ),
      React.createElement(
        'div',
        {
          className: 'player-status-container',
        },
        playerInfos ? playerInfos.map((info) => this.renderStatus(info)) : null,
      ),
      React.createElement(
        'div',
        {
          style: {
            color,
          },
          className: 'country-name',
        },
        countryHeading,
      ),
      React.createElement(
        'div',
        {
          style: {
            color,
          },
          className: 'map-name',
        },
        this.props.mapName,
      ),
      this.props.legacyFlagMask !== false
        ? React.createElement('div', {
            className: 'loading-map-legacy-mask',
            style: this.getLegacyFlagMaskStyle(),
            'aria-hidden': true,
          })
        : null,
      React.createElement(
        'div',
        {
          className: 'loading-map-preview',
          style: this.getMapPreviewStyle(),
        },
        this.props.mapPreviewSrc
          ? React.createElement('img', {
              src: this.props.mapPreviewSrc,
              alt: this.props.mapName,
              draggable: false,
            })
          : null,
        this.renderMapStartMarkers(),
      ),
    );
  }

  private renderMapStartMarkers(): React.ReactElement | null {
    const geometry = this.props.mapPreviewGeometry;
    if (!this.props.mapPreviewSrc || !geometry || !geometry.markers.length) return null;
    const scale = this.getArtworkScale();
    // The panel's border (1px) and padding (4px) leave this same inner box for
    // both <img object-fit=contain> and the SVG's xMidYMid meet transform.
    const fit = Math.min((216 * scale - 10) / geometry.width, (166 * scale - 10) / geometry.height);
    const unitsPerPixel = 1 / fit;
    return React.createElement(
      'svg',
      {
        className: 'loading-map-start-markers',
        viewBox: `0 0 ${geometry.width} ${geometry.height}`,
        preserveAspectRatio: 'xMidYMid meet',
        'aria-hidden': true,
        style: {
          position: 'absolute',
          left: 4,
          top: 4,
          width: 'calc(100% - 8px)',
          height: 'calc(100% - 8px)',
          overflow: 'visible',
          pointerEvents: 'none',
        },
      },
      geometry.markers.map((marker) => React.createElement(
        'text',
        {
          key: marker.index,
          className: 'loading-map-start-marker',
          x: marker.previewX,
          y: marker.previewY,
          'data-start-position': marker.number,
          'data-tile-x': marker.tileX,
          'data-tile-y': marker.tileY,
          'data-preview-x': marker.previewX,
          'data-preview-y': marker.previewY,
          'data-normalized-x': marker.previewX / geometry.width,
          'data-normalized-y': marker.previewY / geometry.height,
          textAnchor: 'middle',
          dominantBaseline: 'central',
          fontFamily: 'Arial, sans-serif',
          fontWeight: 700,
          fontSize: 14 * scale * unitsPerPixel,
          fill: '#ffff00',
          stroke: '#000000',
          strokeWidth: 3 * scale * unitsPerPixel,
          strokeLinejoin: 'round',
          paintOrder: 'stroke fill',
        },
        String(marker.number),
      )),
    );
  }

  renderStatus(info: LoadingScreenPlayerInfo): React.ReactElement {
    const opacity = info.status === PlayerConnectionStatus.Connected ? 1 : 0.5;
    const isCombatant = Boolean(info.country && info.country.name !== OBS_COUNTRY_NAME);
    const hasTeam = isCombatant && Number.isInteger(info.team) && info.team >= 0 && info.team !== NO_TEAM_ID;
    const hasStartPosition = isCombatant && info.startPos !== undefined && Number.isInteger(info.startPos) && info.startPos >= 0;
    const loadPercent = Number.isFinite(info.loadPercent) ? Math.max(0, Math.min(100, Math.floor(info.loadPercent))) : 0;
    const displayName = formatDisplayNickname(info.name);
    const teamValue = hasTeam ? formatTeamId(info.team) : '--';
    const positionValue = hasStartPosition ? String(info.startPos! + 1) : '--';
    const countryLabel = info.country
      ? getCountryUiText(this.props.strings, info.country.name, info.country.uiName || this.props.countryUiNames?.get(info.country.name))
      : '--';
    return React.createElement(
      'div',
      {
        key: info.name,
        className: 'player-status',
        style: {
          opacity,
          color: info.color,
        },
      },
      React.createElement(
        'span',
        { className: 'player-team' },
        ...this.renderStatusLabel(
          hasTeam
            ? this.props.strings.get('GUI:LoadingTeamNo', teamValue)
            : this.props.strings.get('GUI:LoadingTeamUnknown'),
          teamValue,
        ),
      ),
      React.createElement(
        'span',
        { className: 'player-position' },
        ...this.renderStatusLabel(
          hasStartPosition
            ? this.props.strings.get('GUI:LoadingPositionNo', positionValue)
            : this.props.strings.get('GUI:LoadingPositionUnknown'),
          positionValue,
        ),
      ),
      React.createElement(
        'span',
        { className: 'player-progress' },
        React.createElement('progress', { value: String(loadPercent), max: 100, 'aria-label': this.props.strings.get('GUI:LoadingEx') }),
      ),
      React.createElement('span', { className: 'player-progress-value' }, `${loadPercent}%`),
      React.createElement(
        'span',
        {
          className: 'player-country',
          title: countryLabel,
          'aria-label': countryLabel,
          onErrorCapture: (event: React.SyntheticEvent<HTMLSpanElement>) => {
            const image = event.target as HTMLImageElement;
            if (image.tagName === 'IMG') image.style.visibility = 'hidden';
          },
        },
        info.country
          ? React.createElement(OptionalCountryImage, { country: info.country.name, key: info.country.name })
          : null,
      ),
      React.createElement(
        'span',
        { className: 'player-rank-slot' },
        React.createElement(LoadingPlayerRank, {
          name: info.name,
          rankType: info.rankType,
          strings: this.props.strings,
        }),
      ),
      React.createElement(
        'span',
        { className: 'player-name', title: displayName },
        React.createElement('span', { className: 'player-display-name' }, displayName),
      ),
    );
  }

  private renderStatusLabel(text: string, value: string): React.ReactNode[] {
    const valueIndex = text.lastIndexOf(value);
    if (valueIndex < 0) return [text];
    return [
      React.createElement('span', { className: 'player-field-label' }, text.slice(0, valueIndex)),
      React.createElement('span', { className: 'player-field-value' }, value),
      text.slice(valueIndex + value.length),
    ];
  }

  getStyle(bgImageSrc: string | undefined): React.CSSProperties {
    const viewport = this.props.viewport;
    return {
      backgroundImage: bgImageSrc ? `url(${bgImageSrc})` : undefined,
      backgroundSize: 'cover',
      width: viewport.width + 'px',
      height: viewport.height + 'px',
      position: 'absolute',
      left: viewport.x,
      top: viewport.y,
    };
  }

  getMapPreviewStyle(): React.CSSProperties {
    // Retail Yuri's 800px loading-screen preview rectangle. The border belongs
    // inside this exact region, independent of the older art's wider flag.
    const scale = this.getArtworkScale();
    return {
      left: 499 * scale,
      top: 379 * scale,
      width: 216 * scale,
      height: 166 * scale,
      color: this.getMapPreviewAccentColor(),
    };
  }

  getLegacyFlagMaskStyle(): React.CSSProperties {
    // Only older resource art needs this borderless backing to hide the
    // embedded flag and its shadow. New backgrounds already reserve the slot.
    const scale = this.getArtworkScale();
    return { left: 480 * scale, top: 372 * scale, width: 260 * scale, height: 180 * scale };
  }

  private getArtworkScale(): number {
    const { width, height } = this.props.viewport;
    return this.props.bgImageSrc ? Math.max(width / 800, height / 600) : 1;
  }

  private getMapPreviewAccentColor(): string {
    const country = this.props.countryName;
    if (alliedLoadingCountries.has(country)) return '#4c8dff';
    if (sovietLoadingCountries.has(country)) return '#ef5b4a';
    return country === 'YuriCountry' ? '#bf77ff' : '#94a3b8';
  }
}
