export interface DialogButton {
  label: string;
  disabled?: boolean;
  onClick?(): void;
}

export interface DialogProps {
  hidden?: boolean;
  className?: string;
  children?: React.ReactNode;
  buttons: DialogButton[];
  viewport: ScreenRect;
  zIndex?: number;
}
