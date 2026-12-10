import type { ReactNode } from 'react';

export interface MessageBoxPromptApi {
  alert(message: string, buttonLabel: string): Promise<void>;
  confirm(message: ReactNode, confirmLabel: string, cancelLabel: string): Promise<boolean>;
  prompt(message: string, submitLabel: string, cancelLabel: string): Promise<string | undefined>;
}
