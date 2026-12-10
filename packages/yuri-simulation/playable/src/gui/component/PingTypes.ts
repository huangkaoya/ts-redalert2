export enum PingQuality {
  Good = 1,
  Average = 2,
  Bad = 3,
}

export function getPingQuality(ping: number): PingQuality {
  return ping <= 100 ? PingQuality.Good : ping <= 250 ? PingQuality.Average : PingQuality.Bad;
}

export const pingIconByQuality = new Map<PingQuality, string>()
  .set(PingQuality.Bad, 'pingr')
  .set(PingQuality.Average, 'pingy')
  .set(PingQuality.Good, 'pingg');
