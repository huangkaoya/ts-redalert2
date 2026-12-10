type BufferArrayConstructor = {
  new (length: number): ThreeBufferArray;
  new (values: ArrayLike<number>): ThreeBufferArray;
};

type AttributeValueReader = (attribute: ThreeBufferAttributeLike, index: number) => number;

const attributeValueReaders: AttributeValueReader[] = [
  (attribute, index) => attribute.getX(index),
  (attribute, index) => attribute.getY(index),
  (attribute, index) => attribute.getZ(index),
  (attribute, index) => attribute.getW(index),
];

let __export_BufferGeometryUtils: typeof i;
class i {
  static mergeVertices(geometry: ThreeBufferGeometryLike, tolerance = 1e-4): ThreeBufferGeometryLike {
    tolerance = Math.max(tolerance, Number.EPSILON);
    const hashToIndex: Record<string, number> = {};
    const index = geometry.getIndex();
    const positionAttribute = geometry.getAttribute('position');
    const vertexCount = (index || positionAttribute).count;
    let nextIndex = 0;
    const attributeNames = Object.keys(geometry.attributes);
    const attributeValues: Record<string, number[]> = {};
    const morphAttributeValues: Record<string, number[][]> = {};
    const mergedIndexes: number[] = [];
    for (const attributeName of attributeNames) {
      attributeValues[attributeName] = [];
      const morphAttributes = geometry.morphAttributes[attributeName];
      morphAttributes && (morphAttributeValues[attributeName] = new Array(morphAttributes.length).fill(void 0).map(() => []));
    }
    const decimalShift = Math.log10(1 / tolerance);
    const decimalMultiplier = Math.pow(10, decimalShift);
    for (let vertexIndex = 0; vertexIndex < vertexCount; vertexIndex++) {
      const sourceIndex = index ? index.getX(vertexIndex) : vertexIndex;
      let hash = '';
      for (const attributeName of attributeNames) {
        const attribute = geometry.getAttribute(attributeName);
        for (let componentIndex = 0; componentIndex < attribute.itemSize; componentIndex++)
          hash += ~~(attributeValueReaders[componentIndex]!(attribute, sourceIndex) * decimalMultiplier) + ',';
      }
      if (hash in hashToIndex) mergedIndexes.push(hashToIndex[hash]);
      else {
        for (const attributeName of attributeNames) {
          const attribute = geometry.getAttribute(attributeName);
          const morphAttributes = geometry.morphAttributes[attributeName];
          const values = attributeValues[attributeName];
          const morphValues = morphAttributeValues[attributeName];
          for (let componentIndex = 0; componentIndex < attribute.itemSize; componentIndex++) {
            const reader = attributeValueReaders[componentIndex]!;
            values.push(reader(attribute, sourceIndex));
            if (morphAttributes)
              for (let morphIndex = 0; morphIndex < morphAttributes.length; morphIndex++)
                morphValues[morphIndex].push(reader(morphAttributes[morphIndex], sourceIndex));
          }
        }
        ((hashToIndex[hash] = nextIndex), mergedIndexes.push(nextIndex), nextIndex++);
      }
    }
    const mergedGeometry = geometry.clone();
    for (const attributeName of attributeNames) {
      const attribute = geometry.getAttribute(attributeName);
      const AttributeArray = attribute.array.constructor as BufferArrayConstructor;
      const mergedAttribute = new THREE.BufferAttribute(new AttributeArray(attributeValues[attributeName]), attribute.itemSize, attribute.normalized);
      if ((mergedGeometry.addAttribute(attributeName, mergedAttribute), attributeName in morphAttributeValues))
        for (let morphIndex = 0; morphIndex < morphAttributeValues[attributeName].length; morphIndex++) {
          const morphAttribute = geometry.morphAttributes[attributeName][morphIndex];
          const MorphArray = morphAttribute.array.constructor as BufferArrayConstructor;
          mergedGeometry.morphAttributes[attributeName][morphIndex] = new THREE.BufferAttribute(
            new MorphArray(morphAttributeValues[attributeName][morphIndex]),
            morphAttribute.itemSize,
            morphAttribute.normalized,
          );
        }
    }
    return (mergedGeometry.setIndex(new THREE.BufferAttribute(new Uint32Array(mergedIndexes), 1)), mergedGeometry);
  }

  static mergeBufferGeometries(geometries: ThreeBufferGeometryLike[], useGroups = !1): ThreeBufferGeometryLike {
    const indexed = null !== geometries[0].index;
    const attributeNames = new Set(Object.keys(geometries[0].attributes));
    const attributesByName: Record<string, ThreeBufferAttributeLike[]> = {};
    const mergedGeometry = new THREE.BufferGeometry();
    let groupOffset = 0;
    for (let geometryIndex = 0; geometryIndex < geometries.length; geometryIndex++) {
      const geometry = geometries[geometryIndex];
      let attributeCount = 0;
      if (indexed != (null !== geometry.index))
        throw new Error(
          'mergeBufferGeometries() failed with geometry at index ' +
            geometryIndex +
            '. All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them.',
        );
      if (Object.keys(geometry.morphAttributes).length)
        throw new Error(
          'mergeBufferGeometries() failed with geometry at index ' + geometryIndex + '. Morph attributes are not supported',
        );
      for (const attributeName in geometry.attributes) {
        if (!attributeNames.has(attributeName))
          throw new Error(
            'mergeBufferGeometries() failed with geometry at index ' +
              geometryIndex +
              '. All geometries must have compatible attributes; make sure "' +
              attributeName +
              '" attribute exists among all geometries, or in none of them.',
          );
        (void 0 === attributesByName[attributeName] && (attributesByName[attributeName] = []),
          attributesByName[attributeName].push(geometry.attributes[attributeName]),
          attributeCount++);
      }
      if (attributeCount !== attributeNames.size)
        throw new Error(
          'mergeBufferGeometries() failed with geometry at index ' +
            geometryIndex +
            '. Make sure all geometries have the same number of attributes.',
        );
      if (useGroups) {
        let groupCount: number;
        if (indexed) groupCount = geometry.index!.count;
        else {
          if (void 0 === geometry.attributes.position)
            throw new Error(
              'mergeBufferGeometries() failed with geometry at index ' +
                geometryIndex +
                '. The geometry must have either an index or a position attribute',
            );
          groupCount = geometry.attributes.position.count;
        }
        (mergedGeometry.addGroup(groupOffset, groupCount, geometryIndex), (groupOffset += groupCount));
      }
    }
    if (indexed) {
      let vertexOffset = 0;
      const indexes: number[] = [];
      for (let geometryIndex = 0; geometryIndex < geometries.length; geometryIndex++) {
        const geometry = geometries[geometryIndex];
        const index = geometry.index!;
        for (let indexPosition = 0; indexPosition < index.count; indexPosition++) indexes.push(index.getX(indexPosition) + vertexOffset);
        vertexOffset += geometry.attributes.position.count;
      }
      mergedGeometry.setIndex(new THREE.BufferAttribute(new (65535 < indexes.length ? Uint32Array : Uint16Array)(indexes), 1));
    }
    for (const attributeName in attributesByName) {
      const attribute = this.mergeBufferAttributes(attributesByName[attributeName]);
      if (!attribute) throw new Error('mergeBufferGeometries() failed while trying to merge the ' + attributeName + ' attribute.');
      mergedGeometry.addAttribute(attributeName, attribute);
    }
    return mergedGeometry;
  }

  static mergeBufferAttributes(attributes: ThreeBufferAttributeLike[]): ThreeBufferAttributeLike | undefined {
    let arrayConstructor: BufferArrayConstructor | undefined;
    let itemSize: number | undefined;
    let normalized: boolean | undefined;
    let arrayLength = 0;
    for (let attributeIndex = 0; attributeIndex < attributes.length; attributeIndex++) {
      const attribute = attributes[attributeIndex];
      const AttributeArray = attribute.array.constructor as BufferArrayConstructor;
      if (attribute.isInterleavedBufferAttribute)
        throw new Error('mergeBufferAttributes() failed. InterleavedBufferAttributes are not supported.');
      if ((void 0 === arrayConstructor && (arrayConstructor = AttributeArray), arrayConstructor !== AttributeArray))
        throw new Error(
          'mergeBufferAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes.',
        );
      if ((void 0 === itemSize && (itemSize = attribute.itemSize), itemSize !== attribute.itemSize))
        throw new Error(
          'mergeBufferAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes.',
        );
      if ((void 0 === normalized && (normalized = attribute.normalized), normalized !== attribute.normalized))
        throw new Error(
          'mergeBufferAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes.',
        );
      arrayLength += attribute.array.length;
    }
    const mergedArray = new arrayConstructor!(arrayLength);
    let arrayOffset = 0;
    for (let attributeIndex = 0; attributeIndex < attributes.length; attributeIndex++) {
      (mergedArray.set(attributes[attributeIndex].array, arrayOffset), (arrayOffset += attributes[attributeIndex].array.length));
    }
    return new THREE.BufferAttribute(mergedArray, itemSize!, normalized!);
  }
}
__export_BufferGeometryUtils = i;
export { __export_BufferGeometryUtils as BufferGeometryUtils };
