export type ScriptLoadOptions = {
  type?: string;
  charset?: string;
  async?: boolean;
  attrs?: Record<string, string>;
  text?: string;
};

export class ScriptLoader {
  constructor(private readonly document: Document) {}

  load(url: string, options: ScriptLoadOptions = {}): Promise<void> {
    return new Promise((resolve, reject) => {
      const head = this.document.head;
      const script = this.document.createElement('script');

      script.type = options.type || 'text/javascript';
      script.charset = options.charset || 'utf8';
      script.async = options.async === undefined || options.async;
      script.src = url;

      const attrs = options.attrs;
      if (attrs) Object.keys(attrs).forEach((key) => script.setAttribute(key, attrs[key]));
      if (options.text) script.text = options.text;
      script.onload = () => {
        resolve();
      };

      const error = new Error(`Failed to load script "${url}"`);
      script.onerror = () => {
        reject(error);
      };
      head.appendChild(script);
    });
  }
}
