import * as React from 'react';
import { copyErrorText } from '../../util/copyErrorText';

export interface ErrorDetailsProps {
  message: string;
  report: string;
  messageContent?: React.ReactNode;
}

/** Copy is an in-place action: it never dismisses or retries the failed operation. */
export function ErrorDetails({ message, report, messageContent }: ErrorDetailsProps): React.ReactElement {
  const [status, setStatus] = React.useState<'idle' | 'copying' | 'copied' | 'failed'>('idle');
  const [expanded, setExpanded] = React.useState(false);
  const text = React.useRef<HTMLTextAreaElement>(null);
  const mounted = React.useRef(true);
  const copying = React.useRef(false);
  const detailId = React.useId();
  React.useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  React.useEffect(() => {
    if (expanded && text.current) {
      text.current.focus({ preventScroll: true });
      text.current.select();
      text.current.setSelectionRange(0, text.current.value.length);
    }
  }, [expanded, status]);

  const copy = async (): Promise<void> => {
    if (copying.current) return;
    copying.current = true;
    setStatus('copying');
    let copied = false;
    try { copied = await copyErrorText(report); } catch { /* Keep manual details available. */ }
    copying.current = false;
    if (!mounted.current) return;
    setStatus(copied ? 'copied' : 'failed');
    if (!copied) setExpanded(true);
  };

  return React.createElement('div', { className: 'error-details' },
    React.createElement('div', { className: 'error-details-message' }, messageContent ?? message),
    React.createElement('div', { className: 'error-details-actions' },
      React.createElement('button', {
        type: 'button', className: 'dialog-button error-details-copy',
        disabled: status === 'copying', onClick: () => { void copy(); },
      }, status === 'copying' ? '正在复制…' : '复制错误信息'),
      React.createElement('button', {
        type: 'button', className: 'dialog-button', 'aria-expanded': expanded,
        'aria-controls': detailId, onClick: () => setExpanded(value => !value),
      }, expanded ? '收起错误详情' : '查看错误详情'),
    ),
    React.createElement('div', { className: 'error-details-status', role: 'status', 'aria-live': 'polite' },
      status === 'copied' ? '已复制错误信息' : status === 'failed' ? '无法自动复制，请长按下方文本复制' : '',
    ),
    React.createElement('textarea', {
      ref: text, id: detailId, className: 'error-details-text', 'aria-label': '可复制的错误信息',
      readOnly: true, hidden: !expanded, value: report, spellCheck: false,
    }),
  );
}
