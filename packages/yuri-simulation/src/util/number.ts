export function int32ToFloat32(value: number): number {
  const view = new DataView(new ArrayBuffer(4));
  view.setInt32(0, value);
  return view.getFloat32(0);
}
