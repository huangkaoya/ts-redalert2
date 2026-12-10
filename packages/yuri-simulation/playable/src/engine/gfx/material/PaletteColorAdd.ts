interface PaletteColorAddMaterial {
  uniforms?: { colorAddBits?: { value: ThreeVector3Like } };
  defines?: Record<string, string>;
  needsUpdate?: boolean;
}

/** Keep the mask as three small integers so GLSL ES 1.00 can combine it exactly. */
export function setPaletteColorAddWord(material: PaletteColorAddMaterial, word: number): void {
  const bits = material.uniforms?.colorAddBits?.value;
  if (!bits) return;
  const red = (word >>> 11) & 31;
  const green = (word >>> 5) & 63;
  const blue = word & 31;
  if (bits.x === red && bits.y === green && bits.z === blue) return;
  const wasActive = Boolean(bits.x || bits.y || bits.z);
  bits.set(red, green, blue);
  if (wasActive === Boolean(word)) return;
  if (word) (material.defines ??= {}).PALETTE_COLOR_ADD = '';
  else if (material.defines) delete material.defines.PALETTE_COLOR_ADD;
  material.needsUpdate = true;
}
