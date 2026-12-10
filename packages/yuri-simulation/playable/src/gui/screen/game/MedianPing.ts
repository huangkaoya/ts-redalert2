let __export_MedianPing: typeof i;
class i {
  reservoirSize: number;
  reservoir: number[];
  totalSamples: number;

  constructor(reservoirSize = 100) {
    ((this.reservoirSize = reservoirSize), (this.reservoir = []), (this.totalSamples = 0));
  }
  pushSample(sample: number): void {
    var t;
    (this.totalSamples++,
      this.reservoir.length < this.reservoirSize
        ? this.reservoir.push(sample)
        : (t = Math.floor(Math.random() * this.totalSamples)) < this.reservoirSize && (this.reservoir[t] = sample));
  }
  calculate(): number | undefined {
    if (0 !== this.reservoir.length) {
      var e = [...this.reservoir].sort((e, t) => e - t),
        t = Math.floor(e.length / 2);
      return e.length % 2 == 1 ? e[t] : (e[t - 1] + e[t]) / 2;
    }
  }
}
__export_MedianPing = i;
export { __export_MedianPing as MedianPing };
