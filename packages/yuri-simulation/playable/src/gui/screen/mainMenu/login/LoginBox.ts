import { Task } from '@puzzl/core/lib/async/Task';
import React from 'react';
import { HttpRequest } from '../../../../network/HttpRequest';
import type { ServerRegion } from '../../../../network/ServerRegions';
import { MAX_PASS_LEN, MAX_USERNAME_LEN, MIN_USERNAME_LEN } from '../../../../network/WolConfig';
import { LoginDebugUi } from './LoginDebugUi';
import { ServerList } from './ServerList';

export interface LoginBoxApi {
  submit(): void;
}

export interface LoginBoxProps {
  breakingNewsUrl?: string;
  devMode: boolean;
  onRegionChange(regionId: string): void;
  onRegionDoubleClick?(regionId: string): void;
  onRequestRegionRefresh(): void;
  onSubmit(username: string, password: string): void;
  pings: ReadonlyMap<ServerRegion, number | undefined>;
  regions: ServerRegion[];
  selectedRegion?: ServerRegion;
  selectedUser?: string;
  strings: StringLookup;
}

const LoginBoxRenderer = (
  {
    regions,
    selectedRegion,
    selectedUser,
    pings,
    breakingNewsUrl,
    strings,
    devMode,
    onRegionChange,
    onRegionDoubleClick,
    onRequestRegionRefresh,
    onSubmit,
  }: LoginBoxProps,
  apiRef: React.ForwardedRef<LoginBoxApi>,
): React.ReactElement => {
  const form = React.useRef<HTMLFormElement>(null);
  const user = React.useRef<HTMLInputElement>(null);
  const password = React.useRef<HTMLInputElement>(null);
  const [news, setNews] = React.useState<string>();

  React.useEffect(() => {
    const timeout = setTimeout(() => user.current?.focus(), 50);
    return () => clearTimeout(timeout);
  }, []);

  React.useEffect(() => {
    if (!breakingNewsUrl) return;
    const task = new Task(async (cancellation) => {
      let content = await new HttpRequest().fetchHtml(breakingNewsUrl, cancellation);
      content = content.trim();
      if (content.length) setNews(content);
    });
    task.start().catch((error) => console.error(error));
    return () => task.cancel();
  }, [breakingNewsUrl]);

  const submit = (): void => {
    if (user.current && password.current) onSubmit(user.current.value, password.current.value);
  };

  React.useImperativeHandle(apiRef, () => ({
    submit() {
      form.current?.requestSubmit ? form.current.requestSubmit() : submit();
    },
  }));

  return React.createElement(
    'div',
    { className: 'login-wrapper' },
    React.createElement('div', { className: 'title' }, strings.get('GUI:Login')),
    React.createElement(
      'form',
      {
        onSubmit: (event: React.FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          submit();
        },
        className: 'login-form login-box',
        ref: form,
      },
      React.createElement(
        'div',
        { className: 'field' },
        React.createElement('label', null, strings.get('TS:Region')),
        selectedUser && selectedRegion
          ? React.createElement('input', {
              type: 'text',
              value: selectedRegion.label,
              readOnly: true,
            })
          : React.createElement(
              React.Fragment,
              null,
              React.createElement(ServerList, {
                regionId: selectedRegion?.id,
                regions,
                pings,
                strings,
                onChange: onRegionChange,
                onDoubleClick: onRegionDoubleClick,
              }),
              React.createElement('button', {
                type: 'button',
                className: 'icon-button refresh-button',
                onClick: onRequestRegionRefresh,
              }),
            ),
      ),
      React.createElement(
        'div',
        { className: 'field' },
        React.createElement('label', null, strings.get('GUI:Nickname')),
        React.createElement('input', {
          name: 'user',
          type: 'text',
          required: true,
          minLength: MIN_USERNAME_LEN,
          maxLength: MAX_USERNAME_LEN,
          pattern: '[a-zA-Z0-9_\\-]+',
          ref: user,
          value: selectedUser,
          readOnly: !!selectedUser,
        }),
      ),
      React.createElement(
        'div',
        { className: 'field' },
        React.createElement('label', null, strings.get('GUI:Password')),
        React.createElement('input', {
          name: 'pass',
          type: 'password',
          required: true,
          maxLength: MAX_PASS_LEN,
          ref: password,
        }),
      ),
      React.createElement('button', {
        type: 'submit',
        style: {
          visibility: 'hidden',
          position: 'absolute',
          width: 0,
          height: 0,
        },
      }),
    ),
    devMode && React.createElement(LoginDebugUi, { onSubmit }),
    news &&
      React.createElement(
        'fieldset',
        { className: 'news' },
        React.createElement('legend', null, strings.get('GUI:BreakingNews')),
        React.createElement('div', { dangerouslySetInnerHTML: { __html: news } }),
      ),
  );
};

export const LoginBox = React.forwardRef(LoginBoxRenderer);
