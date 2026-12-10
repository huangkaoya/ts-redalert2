export class MapNameLegacyEncoder {
  encode(value: string): string {
    let a: number[] = [],
      n = 0;
    return (
      value.split('').forEach((e, t) => {
        var i = e.charCodeAt(0) << (2 * t - 7 * n),
          r = 127 & i,
          s = (i >> 7) & 127,
          i = (i >> 14) & 127;
        (i && n++, a.push(r, s), i && a.push(i));
      }),
      a.push(0, 0),
      2 <= value.length && a.push(0),
      (a = a.map((e) => 128 ^ e)),
      a.map((e) => String.fromCharCode(e)).join('')
    );
  }

  decode(value: string): string {
    let i = value.split('').map((e) => e.charCodeAt(0));
    for (i = i.map((e) => 128 ^ e); 0 === i[i.length - 1]; ) i.pop();
    let r: number[] = [],
      s = 0,
      a = 0;
    for (; i.length; ) {
      var n = r.length,
        o = i.shift(),
        l = i.shift();
      let e = 0,
        t = !1;
      (-1 !== [1, 2, 3].indexOf(i[0]) || n > s + 3) && ((e = i.shift() ?? 0), (s = n), (t = !0));
      n = (((e ?? 0) << 14) | ((l ?? 0) << 7) | (o ?? 0)) >> (2 * n - 7 * a);
      (r.push(127 & n), t && a++);
    }
    return r.map((e) => String.fromCharCode(e)).join('');
  }
}
