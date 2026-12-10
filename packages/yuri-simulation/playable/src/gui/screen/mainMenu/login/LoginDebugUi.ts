import React from 'react';

export interface LoginDebugUiProps {
  onSubmit(username: string, password: string): void;
}

let __export_TEST_USERS: string[];
let __export_TEST_PASSWORD: string;
let __export_LoginDebugUi: (props: LoginDebugUiProps) => React.ReactElement;
const r = ['test1', 'test2', 'test3', 'test4', 'test5', 'test6', 'test7', 'test8'];
__export_TEST_USERS = r;
__export_TEST_PASSWORD = 'testpass';
__export_LoginDebugUi = ({ onSubmit: t }) =>
  React.createElement(
    'div',
    {
      className: 'login-debug-ui',
    },
    React.createElement(
      'div',
      {
        className: 'login-debug-buttons',
      },
      r.map((e) =>
        React.createElement(
          'button',
          {
            key: e,
            type: 'button',
            className: 'login-debug-button',
            onClick: () => t(e, 'testpass'),
          },
          e,
        ),
      ),
    ),
  );
export {
  __export_TEST_USERS as TEST_USERS,
  __export_TEST_PASSWORD as TEST_PASSWORD,
  __export_LoginDebugUi as LoginDebugUi,
};
