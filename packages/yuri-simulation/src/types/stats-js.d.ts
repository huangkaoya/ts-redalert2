declare module 'stats.js' {
  interface StatsPanel {
    dom?: Node;
    update(value: number, maxValue: number): void;
  }

  interface Stats {
    dom: HTMLElement;
    showPanel(index: number): void;
    begin(): void;
    end(): void;
    addPanel(panel: StatsPanel): void;
  }

  interface StatsConstructor {
    new (): Stats;
    Panel: new (name: string, foreground: string, background: string) => StatsPanel;
  }

  const Stats: StatsConstructor;
  export default Stats;
}
