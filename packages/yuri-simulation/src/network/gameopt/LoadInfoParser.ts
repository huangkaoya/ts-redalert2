export interface LoadInfo {
  name: string;
  status: number;
  loadPercent: number;
  ping: number;
  lagAllowanceMillis: number;
}

export class LoadInfoParser {
  parse(data: string): LoadInfo[] {
    let t: LoadInfo[] = [];
    var i = data.split(',');
    for (let s = 0; s < i.length / 5; ++s) {
      var r = {
        name: i[5 * s],
        status: Number(i[5 * s + 1]),
        loadPercent: Number(i[5 * s + 2]),
        ping: Number(i[5 * s + 3]),
        lagAllowanceMillis: Number(i[5 * s + 4]),
      };
      t.push(r);
    }
    return t;
  }
}
