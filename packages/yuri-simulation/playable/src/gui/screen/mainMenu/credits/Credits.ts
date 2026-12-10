import React from 'react';

export interface CreditsProps {
  contentTpl: string;
  strings: StringLookup;
}

let __export_Credits: (props: CreditsProps) => React.ReactElement;
__export_Credits = ({ contentTpl: e, strings: i }) => {
  var t = e
    .replace(/\{([^}]+)\}/g, (e, t) => i.get(t))
    .replace(/<([^>]+)>/g, (e, t) =>
      t.match(/^(https?|mailto):(\/\/)?/)
        ? `<a href='${encodeURI(t)}' target='_blank' rel='noopener'>${encodeURI(t)}</a>`
        : '',
    )
    .replace(/\t*\r?\n/g, '<br />')
    .replace(
      /([^>]+)\t+([^<]+)<br \/>/g,
      `<div class='def'>
                <span class='title'>$1</span>
                <span class='filler'></span>
                <span class='name'>$2</span>
            </div>`,
    );
  return React.createElement(
    'div',
    {
      className: 'credits-container',
    },
    React.createElement('div', {
      className: 'credits',
      dangerouslySetInnerHTML: {
        __html: t,
      },
    }),
  );
};
export { __export_Credits as Credits };
