export function setupFullScreenChangeListener(document: Document, onChange: (enabled: boolean) => void): (() => void) | undefined {
  if (document.fullscreenEnabled) {
    let shortcutEnabled = true;
    const handleChange = () => {
      const enabled = !!document.fullscreenElement;
      if (enabled) shortcutEnabled = false;
      else setTimeout(() => (shortcutEnabled = true), 100);
      onChange(enabled);
    };
    const handleKeyUp = async (event: KeyboardEvent) => {
      if (event.keyCode === 122 && shortcutEnabled && !document.fullscreenElement) {
        try {
          await document.documentElement.requestFullscreen();
        } catch {
          console.warn('Full screen permission denied by user.');
        }
      }
    };
    document.addEventListener('fullscreenchange', handleChange);
    document.addEventListener('keyup', handleKeyUp);
    return () => {
      document.removeEventListener('fullscreenchange', handleChange);
      document.removeEventListener('keyup', handleKeyUp);
    };
  }
  console.warn('Browser fullscreen API not available.');
  return undefined;
}
