import React from 'react';
import { List, ListItem } from '../../../../component/List';
import { Option } from '../../../../component/Option';
import { Select } from '../../../../component/Select';

export enum SortType {
  None = '',
  NameAsc = 'nameAsc',
  NameDesc = 'nameDesc',
  MaxSlotsAsc = 'maxSlotsAsc',
  MaxSlotsDesc = 'maxSlotsDesc',
}

export interface MapSelGameMode {
  description: string;
  id: number;
  label: string;
}

export interface MapSelMap {
  mapName: string;
  mapTitle: string;
  maxSlots: number;
}

export interface MapSelProps {
  gameModes: MapSelGameMode[];
  initialSortType: SortType;
  maps: MapSelMap[];
  onSelectGameMode(gameMode: MapSelGameMode): void;
  onSelectMap(mapName: string, submit: boolean): void;
  onSelectSort(sortType: SortType): void;
  selectedGameMode: MapSelGameMode | undefined;
  selectedMapName: string | undefined;
  strings: StringLookup;
}

export function sortMaps(maps: MapSelMap[], sortType: SortType): MapSelMap[] {
  switch (sortType) {
    case SortType.None:
      return maps;
    case SortType.NameAsc:
      return maps.sort((first, second) => first.mapTitle.localeCompare(second.mapTitle));
    case SortType.NameDesc:
      return maps.sort((first, second) => second.mapTitle.localeCompare(first.mapTitle));
    case SortType.MaxSlotsAsc:
      return maps.sort((first, second) => first.maxSlots - second.maxSlots);
    case SortType.MaxSlotsDesc:
      return maps.sort((first, second) => second.maxSlots - first.maxSlots);
    default:
      throw new Error(`Unsupported sort type "${sortType}"`);
  }
}

export const MapSel = ({
  strings,
  gameModes,
  maps,
  selectedGameMode,
  selectedMapName,
  initialSortType,
  onSelectGameMode,
  onSelectMap,
  onSelectSort,
}: MapSelProps): React.ReactElement => {
  const selectedMap = React.useRef<HTMLDivElement | null>(null);
  const [filteredMaps, setFilteredMaps] = React.useState<MapSelMap[]>(maps);
  const [filterText, setFilterText] = React.useState('');
  const [sortType, setSortType] = React.useState(initialSortType);

  const filterMaps = (): void => {
    setFilteredMaps(
      sortMaps(
        maps.filter((map) => map.mapTitle.toLowerCase().includes(filterText.toLowerCase())),
        sortType,
      ),
    );
  };

  React.useEffect(() => {
    filterMaps();
  }, [maps, filterText, sortType]);
  React.useEffect(() => {
    const timeout = setTimeout(() => selectedMap.current?.scrollIntoView(), 50);
    return () => clearTimeout(timeout);
  }, [maps]);

  return React.createElement(
    'div',
    { className: 'map-sel-form' },
    React.createElement('div', { className: 'map-sel-title' }, strings.get('GUI:SelectEngagement')),
    React.createElement(
      'div',
      { className: 'map-sel-body' },
      React.createElement(
        'div',
        { className: 'map-sel-game-mode' },
        React.createElement(
          List,
          {
            title: strings.get('GUI:GameType'),
            className: 'game-mode-list',
            tooltip: strings.get('STT:ScenarioListGameType'),
          },
          gameModes.map((gameMode) =>
            React.createElement(
              ListItem,
              {
                key: gameMode.id,
                selected: selectedGameMode === gameMode,
                onClick: () => onSelectGameMode(gameMode),
                'data-r-tooltip': strings.get(gameMode.description),
              },
              strings.get(gameMode.label),
            ),
          ),
        ),
      ),
      React.createElement(
        'div',
        { className: 'map-sel-map' },
        React.createElement(
          List,
          {
            title: React.createElement(
              'div',
              { className: 'map-list-title' },
              React.createElement('div', null, strings.get('GUI:GameMap')),
              React.createElement(
                'div',
                { className: 'map-list-sort', 'data-r-tooltip': strings.get('STT:SortBy') },
                React.createElement('label', null, '⇵'),
                React.createElement(
                  Select<SortType>,
                  {
                    initialValue: sortType,
                    onSelect: (nextSortType: SortType) => {
                      setSortType(nextSortType);
                      onSelectSort(nextSortType);
                    },
                    className: 'map-list-sort-select',
                  },
                  React.createElement(Option, { value: SortType.None, label: strings.get('TS:SortNone') }),
                  React.createElement(Option, { value: SortType.NameAsc, label: strings.get('TS:SortName') + ' ↓' }),
                  React.createElement(Option, { value: SortType.NameDesc, label: strings.get('TS:SortName') + ' ↑' }),
                  React.createElement(Option, { value: SortType.MaxSlotsAsc, label: strings.get('TS:SortMaxSlots') + ' ↓' }),
                  React.createElement(Option, { value: SortType.MaxSlotsDesc, label: strings.get('TS:SortMaxSlots') + ' ↑' }),
                ),
              ),
            ),
            className: 'map-list',
            tooltip: strings.get('STT:ScenarioListMaps'),
          },
          filteredMaps.map((map) => {
            const selected = map.mapName === selectedMapName;
            return React.createElement(
              ListItem,
              {
                key: map.mapName,
                selected,
                innerRef: selected ? selectedMap : null,
                onClick: () => onSelectMap(map.mapName, false),
                onDoubleClick: () => onSelectMap(map.mapName, true),
              },
              map.mapTitle,
            );
          }),
        ),
        React.createElement(
          'div',
          { className: 'map-sel-search' },
          React.createElement(
            'label',
            null,
            React.createElement('span', null, strings.get('GUI:Search')),
            React.createElement('input', {
              type: 'text',
              className: 'new-message',
              value: filterText,
              onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
                setFilterText(event.target.value);
              },
            }),
          ),
        ),
      ),
    ),
  );
};
