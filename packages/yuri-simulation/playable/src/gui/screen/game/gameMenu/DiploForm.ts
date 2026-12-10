import React from 'react';
import { AllianceStatus } from '../../../../game/Alliances';
import { OBS_COUNTRY_NAME, aiUiNames } from '../../../../game/gameopts/constants';
import { RECIPIENT_ALL, RECIPIENT_TEAM } from '../../../../network/gservConfig';
import { PlayerConnectionStatus } from '../../../../network/gamestate/PlayerConnectionStatus';
import { Chat } from '../../../component/Chat';
import { CountryIcon } from '../../../component/CountryIcon';
import { PingIndicator } from '../../../component/PingIndicator';
import { formatDisplayNickname } from '../../../../util/nicknameCodec';
import type { DiploFormProps, DiploPlayerInfo } from './DiploFormTypes';

function toggleLabel(strings: StringLookup, enabled: boolean): string {
  return strings.get(enabled ? 'TXT_ON' : 'TXT_OFF');
}

function renderPlayerRow(
  playerInfo: DiploPlayerInfo,
  index: number,
  props: DiploFormProps,
): React.ReactElement {
  const { player, muted, allianceToggleable, alliance } = playerInfo;
  const { strings, localPlayer, conInfos, alliancesAllowed, singlePlayer, onToggleAlliance, onToggleChat } = props;
  const connection = conInfos?.find((info) => info.name === player.name);
  const ping = connection?.status === PlayerConnectionStatus.Connected ? connection.ping : undefined;
  const allianceRequestedByLocalPlayer = alliance?.status === AllianceStatus.Requested && alliance.players.first === localPlayer;
  return React.createElement(
    'tr',
    {
      key: index,
      style: { color: player.defeated ? 'grey' : player.color.asHexString() },
    },
    React.createElement(
      'td',
      { className: 'player-country' },
      React.createElement(CountryIcon, { country: player.country ? player.country.name : OBS_COUNTRY_NAME }),
    ),
    React.createElement(
      'td',
      { className: 'player-ping' },
      ping !== undefined && React.createElement(PingIndicator, { ping, strings }),
    ),
    React.createElement(
      'td',
      { className: 'player-name' },
      player.isAi && !props.gameOpts.ranked && aiUiNames.get(player.aiDifficulty)
        ? strings.get(aiUiNames.get(player.aiDifficulty)!)
        : formatDisplayNickname(player.name),
    ),
    React.createElement(
      'td',
      { className: 'player-alliance' },
      (!localPlayer?.isObserver || localPlayer.defeated) &&
        React.createElement('input', {
          type: 'checkbox',
          name: 'alliance',
          'aria-label': `${strings.get('GUI:Allies')}: ${player.name}`,
          className:
            alliance?.status === AllianceStatus.Requested
              ? allianceRequestedByLocalPlayer
                ? 'semi-checked-left'
                : 'semi-checked-right'
              : undefined,
          disabled: !alliancesAllowed || !allianceToggleable || !player.isCombatant(),
          checked: alliance?.status === AllianceStatus.Formed,
          onChange: () => onToggleAlliance(player, !((alliance?.status === AllianceStatus.Formed) || allianceRequestedByLocalPlayer)),
        }),
    ),
    !singlePlayer &&
      React.createElement(
        'td',
        { className: 'player-chat' },
        !player.isAi &&
          React.createElement('input', {
            type: 'checkbox',
            name: 'mute',
            'aria-label': `${strings.get('GUI:Chat')}: ${player.name}`,
            checked: !muted,
            onChange: (event: React.ChangeEvent<HTMLInputElement>) => onToggleChat(player, event.target.checked),
          }),
      ),
    React.createElement('td', { className: 'player-kills' }, !player.isObserver || player.defeated ? player.getUnitsKilled() : undefined),
  );
}

export function DiploForm(props: DiploFormProps): React.ReactElement {
  const {
    strings,
    playerInfos,
    localPlayer,
    taunts,
    singlePlayer,
    alliancesAllowed,
    gameModes,
    gameOpts,
    skirmishOptions,
    mapName,
    messages,
    chatHistory,
    conInfos,
    onToggleTaunts,
    onToggleAlliance,
    onToggleChat,
    onSendMessage,
    onCancelMessage,
  } = props;
  const gameType = strings.get(gameModes.getById(gameOpts.gameMode).label);
  const localPing = conInfos?.find((info) => info.name === localPlayer?.name)?.ping;

  return React.createElement(
    'div',
    { className: 'diplo-form' },
    React.createElement(
      'div',
      { className: 'players' },
      React.createElement(
        'table',
        null,
        React.createElement(
          'thead',
          null,
          React.createElement(
            'tr',
            null,
            React.createElement('th', { className: 'player-country' }),
            React.createElement('th', { className: 'player-ping' }),
            React.createElement('th', { className: 'player-name' }, strings.get('GUI:Player')),
            React.createElement('th', { className: 'player-alliance' }, strings.get('GUI:Allies')),
            !singlePlayer && React.createElement('th', { className: 'player-chat' }, strings.get('GUI:Chat')),
            React.createElement('th', { className: 'player-kills' }, strings.get('GUI:Kills')),
          ),
        ),
        React.createElement(
          'tbody',
          null,
          localPlayer &&
            React.createElement(
              'tr',
              { style: { color: localPlayer.defeated ? 'grey' : localPlayer.color.asHexString() } },
              React.createElement(
                'td',
                { className: 'player-country' },
                React.createElement(CountryIcon, { country: localPlayer.country ? localPlayer.country.name : OBS_COUNTRY_NAME }),
              ),
              React.createElement(
                'td',
                { className: 'player-ping' },
                localPing !== undefined && React.createElement(PingIndicator, { ping: localPing, strings }),
              ),
              React.createElement('td', { className: 'player-name' }, formatDisplayNickname(localPlayer.name)),
              React.createElement('td', { className: 'player-alliance' }),
              !singlePlayer && React.createElement('td', { className: 'player-chat' }),
              React.createElement('td', { className: 'player-kills' }, !localPlayer.isObserver || localPlayer.defeated ? localPlayer.getUnitsKilled() : undefined),
            ),
          playerInfos.map((playerInfo, index) => renderPlayerRow(playerInfo, index, props)),
        ),
      ),
    ),
    React.createElement(
      'div',
      { className: 'diplo-form-footer' },
      React.createElement(
        'div',
        { className: 'game-settings' },
        React.createElement('div', null, strings.get('TXT_MAP', mapName)),
        React.createElement(
          'div',
          null,
          [
            strings.get('GUI:GameType') + ': ' + gameType,
            strings.get('GUI:ShortGame') + ': ' + toggleLabel(strings, gameOpts.shortGame),
            strings.get('GUI:CratesAppear') + ': ' + toggleLabel(strings, gameOpts.cratesAppear),
            strings.get('GUI:SuperWeaponsAllowed') + ': ' + toggleLabel(strings, gameOpts.superWeapons),
            strings.get('GUI:DestroyableBridges') + ': ' + toggleLabel(strings, gameOpts.destroyableBridges),
            strings.get('GUI:MultiEngineer') + ': ' + toggleLabel(strings, gameOpts.multiEngineer),
            strings.get('GUI:NoDogEngiKills') + ': ' + toggleLabel(strings, gameOpts.noDogEngiKills),
            strings.get('GUI:InstantCapture') + ': ' + toggleLabel(strings, gameOpts.instantCapture),
            strings.get('GUI:DelayedOils') + ': ' + toggleLabel(strings, gameOpts.delayedOils),
            ...(skirmishOptions?.testMode !== undefined
              ? [strings.get('GUI:TestMode') + ': ' + toggleLabel(strings, skirmishOptions.testMode)]
              : []),
            ...(skirmishOptions?.testModeNormalSettlement !== undefined
              ? [strings.get('GUI:TestModeNormalSettlement') + ': ' + toggleLabel(strings, skirmishOptions.testModeNormalSettlement)]
              : []),
            ...(skirmishOptions?.repeatCapture !== undefined
              ? [strings.get('GUI:RepeatCapture') + ': ' + toggleLabel(strings, skirmishOptions.repeatCapture)]
              : []),
          ].join(', '),
        ),
      ),
      !singlePlayer &&
        React.createElement(
          'div',
          { 'data-r-tooltip': strings.get('STT:TauntsOn') },
          React.createElement(
            'label',
            null,
            React.createElement('input', {
              type: 'checkbox',
              name: 'taunts',
              checked: !!taunts,
              disabled: taunts === undefined,
              onChange: (event: React.ChangeEvent<HTMLInputElement>) => onToggleTaunts(event.target.checked),
            }),
            ' ',
            React.createElement('span', null, strings.get('GUI:TauntsOn')),
          ),
        ),
      !singlePlayer &&
        messages &&
        chatHistory &&
        localPlayer &&
        React.createElement(
          'div',
          { className: 'chat' },
          React.createElement(Chat, {
            localUsername: localPlayer.name,
            messages,
            chatHistory,
            channels: [RECIPIENT_ALL, RECIPIENT_TEAM],
            strings,
            userColors: new Map([localPlayer, ...playerInfos.map((playerInfo) => playerInfo.player)].map((player) => [player.name, player.color.asHexString()])),
            onSendMessage,
            onCancelMessage,
          }),
        ),
    ),
  );
}
