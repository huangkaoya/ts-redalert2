import * as React from 'react';

export interface UpdateNoteItem {
  title: string;
  text: string;
}

export interface UpdateNotes {
  version: string;
  items: UpdateNoteItem[];
}

export async function loadUpdateNotes(): Promise<UpdateNotes | undefined> {
  try {
    const url = new URL('/updates.json', window.location.origin);
    url.searchParams.set('check', String(Date.now()));
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) return undefined;
    return parseUpdateNotes(await response.json());
  } catch (error) {
    console.warn('Unable to load update notes.', error);
    return undefined;
  }
}

export function parseUpdateNotes(value: unknown): UpdateNotes | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const record = value as { version?: unknown; items?: unknown };
  const version = typeof record.version === 'string' ? record.version.trim() : '';
  if (!version || !Array.isArray(record.items)) return undefined;
  const items = record.items.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const entry = item as { title?: unknown; text?: unknown };
    const title = typeof entry.title === 'string' ? entry.title.trim() : '';
    const text = typeof entry.text === 'string' ? entry.text.trim() : '';
    return title && text ? [{ title, text }] : [];
  });
  return items.length ? { version, items } : undefined;
}

export function renderUpdateNotes(notes: UpdateNotes): React.ReactElement {
  return React.createElement(
    'div',
    { className: 'update-notes' },
    React.createElement('div', { className: 'update-notes-version' }, `版本 ${notes.version}`),
    React.createElement(
      'div',
      { className: 'update-notes-items' },
      notes.items.map((item, index) =>
        React.createElement(
          'div',
          { className: 'update-notes-item', key: `${item.title}-${index}` },
          React.createElement('div', { className: 'update-notes-item-title' }, item.title),
          React.createElement('div', { className: 'update-notes-item-text' }, item.text),
        ),
      ),
    ),
  );
}
