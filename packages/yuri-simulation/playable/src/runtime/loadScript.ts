const loadedScripts = new Map<string, Promise<void>>();

function resolveScriptSrc(src: string): string {
  return new URL(src, window.location.href).toString();
}

export function loadScript(src: string, isLoaded?: () => boolean): Promise<void> {
  if (isLoaded?.()) {
    return Promise.resolve();
  }
  const absoluteSrc = resolveScriptSrc(src);
  const existing = loadedScripts.get(absoluteSrc);
  if (existing) {
    return existing;
  }
  const promise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = absoluteSrc;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load script: ' + absoluteSrc));
    document.head.appendChild(script);
  });
  loadedScripts.set(absoluteSrc, promise);
  return promise;
}

export function unloadScript(src: string): void {
  const absoluteSrc = resolveScriptSrc(src);
  loadedScripts.delete(absoluteSrc);
  for (const script of document.querySelectorAll<HTMLScriptElement>('script[src]')) {
    if (script.src === absoluteSrc) {
      script.remove();
    }
  }
}
