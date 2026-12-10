import React from 'react';

export type SidebarTitleProps = { title: string };

let __export_SidebarTitle: (props: SidebarTitleProps) => React.ReactElement;
__export_SidebarTitle = ({ title }) =>
  React.createElement(
    'div',
    {
      className: 'sidebar-title',
    },
    title,
  );
export { __export_SidebarTitle as SidebarTitle };
