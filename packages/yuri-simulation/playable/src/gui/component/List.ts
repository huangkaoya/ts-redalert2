import classNames from 'classnames';
import React from 'react';

export interface ListProps {
  children?: React.ReactNode;
  className?: string;
  title?: React.ReactNode;
  innerRef?: React.Ref<HTMLDivElement>;
  tooltip?: string;
}

export interface ListItemProps extends React.HTMLAttributes<HTMLDivElement> {
  'data-r-tooltip'?: string;
  selected?: boolean;
  disabled?: boolean;
  tooltip?: string;
  innerRef?: React.Ref<HTMLDivElement>;
}

export interface ListHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  tooltip?: string;
  innerRef?: React.Ref<HTMLDivElement>;
}

let __export_List: (props: ListProps) => React.ReactElement;
let __export_ListItem: (props: ListItemProps) => React.ReactElement;
let __export_ListHeader: (props: ListHeaderProps) => React.ReactElement;
__export_List = ({ children: e, className: t, title: i, innerRef: r, tooltip: s }) =>
  React.createElement(
    React.Fragment,
    null,
    i &&
      React.createElement(
        'div',
        {
          className: 'list-title',
        },
        i,
      ),
    React.createElement(
      'div',
      {
        ref: r,
        className: classNames('list', t),
        'data-r-tooltip': s,
      },
      e,
    ),
  );
__export_ListItem = ({ children: e, selected: t, disabled: i, tooltip: r, className: s, innerRef: a, ...n }) =>
  React.createElement(
    'div',
    {
      ref: a,
      className: classNames(
        'list-item',
        {
          selected: t,
          disabled: i,
        },
        s,
      ),
      'data-r-tooltip': r,
      ...n,
    },
    e,
  );
__export_ListHeader = ({ children: e, tooltip: t, className: i, innerRef: r, ...s }) =>
  React.createElement(
    'div',
    {
      ref: r,
      className: classNames('list-header', i),
      'data-r-tooltip': t,
      ...s,
    },
    e,
  );
export { __export_List as List, __export_ListItem as ListItem, __export_ListHeader as ListHeader };
