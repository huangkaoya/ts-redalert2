class i {
  static BASE_TICKS_PER_SECOND: number;

  static computeGameSpeed(e: number): number {
      let t;
      return ((t = 6 === e ? 60 : 5 === e ? 45 : 60 / (6 - e)), t / i.BASE_TICKS_PER_SECOND);
  }
}
i.BASE_TICKS_PER_SECOND = 15;
export const GameSpeed: typeof i = i;
