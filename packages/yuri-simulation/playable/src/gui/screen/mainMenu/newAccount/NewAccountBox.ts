import React from 'react';
import { MAX_PASS_LEN, MAX_USERNAME_LEN, MIN_PASS_LEN, MIN_USERNAME_LEN } from '../../../../network/WolConfig';

export interface NewAccountRegion {
  available: boolean;
  id: string;
  label: string;
}

export interface NewAccountSubmission {
  pass: string;
  passMatch: boolean;
  regionId: string;
  user: string;
}

export interface NewAccountBoxApi {
  submit(): void;
}

export interface NewAccountBoxProps {
  initialRegion: NewAccountRegion;
  onRegionChange(regionId: string): void;
  onSubmit(submission: NewAccountSubmission): void;
  regions: NewAccountRegion[];
  strings: StringLookup;
}

const NewAccountBoxRenderer = (
  { regions, initialRegion, strings, onRegionChange, onSubmit }: NewAccountBoxProps,
  apiRef: React.ForwardedRef<NewAccountBoxApi>,
): React.ReactElement => {
  const [regionId, setRegionId] = React.useState(initialRegion.id);
  const form = React.useRef<HTMLFormElement>(null);
  const user = React.useRef<HTMLInputElement>(null);
  const pass = React.useRef<HTMLInputElement>(null);
  const confirmPass = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    setTimeout(() => user.current?.focus(), 50);
  }, []);

  const submit = (): void => {
    onSubmit({
      user: user.current!.value,
      pass: pass.current!.value,
      passMatch: pass.current!.value === confirmPass.current!.value,
      regionId,
    });
  };

  React.useImperativeHandle(apiRef, () => ({
    submit() {
      form.current?.requestSubmit ? form.current.requestSubmit() : submit();
    },
  }));

  return React.createElement(
    'div',
    { className: 'login-wrapper new-account-box' },
    React.createElement('div', { className: 'title' }, strings.get('GUI:NewAccount')),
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
      regions.length > 1
        ? React.createElement(
            'div',
            { className: 'field' },
            React.createElement('label', null, strings.get('TS:Region')),
            React.createElement(
              'select',
              {
                name: 'server',
                value: regionId,
                onChange: (event: React.ChangeEvent<HTMLSelectElement>) => {
                  const selectedRegion = event.target.value;
                  setRegionId(selectedRegion);
                  onRegionChange(selectedRegion);
                },
              },
              regions.map((region) =>
                React.createElement(
                  'option',
                  {
                    value: region.id,
                    key: region.id,
                    disabled: !region.available,
                  },
                  region.label,
                ),
              ),
            ),
          )
        : React.createElement('input', {
            type: 'hidden',
            name: 'server',
            value: regionId,
          }),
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
          pattern: '[A-Za-z0-9_\\-]+',
          title: '只能使用英文字母、数字、- 和 _',
          ref: user,
          autoComplete: 'off',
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
          minLength: MIN_PASS_LEN,
          maxLength: MAX_PASS_LEN,
          ref: pass,
          autoComplete: 'off',
        }),
      ),
      React.createElement(
        'div',
        { className: 'field' },
        React.createElement('label', null, strings.get('GUI:Re-enterPassword')),
        React.createElement('input', {
          name: 'confirmPass',
          type: 'password',
          required: true,
          ref: confirmPass,
          autoComplete: 'off',
        }),
      ),
      React.createElement('button', {
        type: 'submit',
        style: { visibility: 'hidden' },
      }),
    ),
  );
};

export const NewAccountBox = React.forwardRef(NewAccountBoxRenderer);
