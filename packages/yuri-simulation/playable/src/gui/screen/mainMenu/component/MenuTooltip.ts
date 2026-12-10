import classNames from 'classnames';
import React, { useEffect, useState } from 'react';

export interface MenuTooltipProps {
  monitorContainer: {
    getElement(): HTMLElement;
  };
}

let __export_MenuTooltip: (props: MenuTooltipProps) => React.ReactElement;
__export_MenuTooltip = ({ monitorContainer: t }) => {
  const [e, s] = useState(''),
    [i, r] = useState(!1);
  return (
    useEffect(() => {
      let i = t.getElement(),
        r: EventTarget | null | undefined;
      const e = (e: MouseEvent) => {
        let t = e.target as HTMLElement;
        if (t !== r) {
          r = t;
          let e = t.getAttribute?.('data-r-tooltip');
          for (; t && t !== i && !e; ) ((t = t.parentElement as HTMLElement), (e = t.getAttribute('data-r-tooltip')));
          s(e || '');
        }
      };
      return (
        i.addEventListener('mousemove', e),
        i.addEventListener('mouseleave', e),
        () => {
          (i.removeEventListener('mousemove', e), i.removeEventListener('mouseleave', e));
        }
      );
    }, []),
    useEffect(() => {
      r(!1);
      const e = setTimeout(() => r(!0), 10);
      return () => clearTimeout(e);
    }, [e]),
    React.createElement(
      'div',
      {
        className: classNames('menu-tooltip', {
          anim: i,
        }),
      },
      e,
    )
  );
};
export { __export_MenuTooltip as MenuTooltip };
