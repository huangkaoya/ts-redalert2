import { GameMath } from './GameMath';
import { Vector3 } from './Vector3';

interface Matrix4Base extends ThreeMatrix4Like {
  elements: number[];
  copy(matrix: ThreeMatrix4Like): this;
  determinant(): number;
  set(
    n11: number, n12: number, n13: number, n14: number,
    n21: number, n22: number, n23: number, n24: number,
    n31: number, n32: number, n33: number, n34: number,
    n41: number, n42: number, n43: number, n44: number,
  ): this;
}

interface Matrix4Vector extends ThreeVector3Like {
  crossVectors(first: ThreeVector3Like, second: ThreeVector3Like): this;
  setFromMatrixColumn(matrix: ThreeMatrix4Like, column: number): this;
  subVectors(first: ThreeVector3Like, second: ThreeVector3Like): this;
}

type Matrix4BaseConstructor = new () => Matrix4Base;
type Matrix4VectorConstructor = new () => Matrix4Vector;
type QuaternionTarget = { setFromRotationMatrix(matrix: ThreeMatrix4Like): unknown };

/** Intentional THREE facade boundary — not castBridge. */
const Matrix4Base = THREE.Matrix4 as never as Matrix4BaseConstructor;
const Matrix4Vector = Vector3 as never as Matrix4VectorConstructor;

export class Matrix4 extends Matrix4Base {
  extractRotation(matrix: ThreeMatrix4Like): this {
    const elements = this.elements;
    const source = matrix.elements;
    const scaleX = 1 / temporaryVector.setFromMatrixColumn(matrix, 0).length();
    const scaleY = 1 / temporaryVector.setFromMatrixColumn(matrix, 1).length();
    const scaleZ = 1 / temporaryVector.setFromMatrixColumn(matrix, 2).length();
    elements[0] = source[0] * scaleX;
    elements[1] = source[1] * scaleX;
    elements[2] = source[2] * scaleX;
    elements[3] = 0;
    elements[4] = source[4] * scaleY;
    elements[5] = source[5] * scaleY;
    elements[6] = source[6] * scaleY;
    elements[7] = 0;
    elements[8] = source[8] * scaleZ;
    elements[9] = source[9] * scaleZ;
    elements[10] = source[10] * scaleZ;
    elements[11] = 0;
    elements[12] = 0;
    elements[13] = 0;
    elements[14] = 0;
    elements[15] = 1;
    return this;
  }

  makeRotationFromEuler(euler: ThreeEulerLike): this {
    if (!(euler && euler.isEuler))
      console.error('THREE.Matrix4: .makeRotationFromEuler() now expects a Euler rotation rather than a Vector3 and order.');
    const elements = this.elements;
    const x = euler.x;
    const y = euler.y;
    const z = euler.z;
    const cosX = GameMath.cos(x);
    const sinX = GameMath.sin(x);
    const cosY = GameMath.cos(y);
    const sinY = GameMath.sin(y);
    const cosZ = GameMath.cos(z);
    const sinZ = GameMath.sin(z);
    let ae: number, af: number, be: number, bf: number, ce: number, cf: number, de: number, df: number, ac: number, ad: number, bc: number, bd: number;
    if (euler.order === 'XYZ') {
      (ae = cosX * cosZ, af = cosX * sinZ, be = sinX * cosZ, bf = sinX * sinZ,
      elements[0] = cosY * cosZ, elements[4] = -cosY * sinZ, elements[8] = sinY,
      elements[1] = af + be * sinY, elements[5] = ae - bf * sinY, elements[9] = -sinX * cosY,
      elements[2] = bf - ae * sinY, elements[6] = be + af * sinY, elements[10] = cosX * cosY);
    } else if (euler.order === 'YXZ') {
      (ce = cosY * cosZ, cf = cosY * sinZ, de = sinY * cosZ, df = sinY * sinZ,
      elements[0] = ce + df * sinX, elements[4] = de * sinX - cf, elements[8] = cosX * sinY,
      elements[1] = cosX * sinZ, elements[5] = cosX * cosZ, elements[9] = -sinX,
      elements[2] = cf * sinX - de, elements[6] = df + ce * sinX, elements[10] = cosX * cosY);
    } else if (euler.order === 'ZXY') {
      (ce = cosY * cosZ, cf = cosY * sinZ, de = sinY * cosZ, df = sinY * sinZ,
      elements[0] = ce - df * sinX, elements[4] = -cosX * sinZ, elements[8] = de + cf * sinX,
      elements[1] = cf + de * sinX, elements[5] = cosX * cosZ, elements[9] = df - ce * sinX,
      elements[2] = -cosX * sinY, elements[6] = sinX, elements[10] = cosX * cosY);
    } else if (euler.order === 'ZYX') {
      (ae = cosX * cosZ, af = cosX * sinZ, be = sinX * cosZ, bf = sinX * sinZ,
      elements[0] = cosY * cosZ, elements[4] = be * sinY - af, elements[8] = ae * sinY + bf,
      elements[1] = cosY * sinZ, elements[5] = bf * sinY + ae, elements[9] = af * sinY - be,
      elements[2] = -sinY, elements[6] = sinX * cosY, elements[10] = cosX * cosY);
    } else if (euler.order === 'YZX') {
      (ac = cosX * cosY, ad = cosX * sinY, bc = sinX * cosY, bd = sinX * sinY,
      elements[0] = cosY * cosZ, elements[4] = bd - ac * sinZ, elements[8] = bc * sinZ + ad,
      elements[1] = sinZ, elements[5] = cosX * cosZ, elements[9] = -sinX * cosZ,
      elements[2] = -sinY * cosZ, elements[6] = ad * sinZ + bc, elements[10] = ac - bd * sinZ);
    } else if (euler.order === 'XZY') {
      (ac = cosX * cosY, ad = cosX * sinY, bc = sinX * cosY, bd = sinX * sinY,
      elements[0] = cosY * cosZ, elements[4] = -sinZ, elements[8] = sinY * cosZ,
      elements[1] = ac * sinZ + bd, elements[5] = cosX * cosZ, elements[9] = ad * sinZ - bc,
      elements[2] = bc * sinZ - ad, elements[6] = sinX * cosZ, elements[10] = bd * sinZ + ac);
    }
    elements[3] = 0; elements[7] = 0; elements[11] = 0; elements[12] = 0; elements[13] = 0; elements[14] = 0; elements[15] = 1;
    return this;
  }

  lookAt(eye: ThreeVector3Like, target: ThreeVector3Like, up: ThreeVector3Like): this {
    firstVector.set(0, 0, 0); secondVector.set(0, 0, 0); thirdVector.set(0, 0, 0);
    const elements = this.elements;
    thirdVector.subVectors(eye, target);
    if (thirdVector.lengthSq() === 0) thirdVector.z = 1;
    thirdVector.normalize();
    firstVector.crossVectors(up, thirdVector);
    if (firstVector.lengthSq() === 0) {
      if (Math.abs(up.z) === 1) thirdVector.x += 1e-4;
      else thirdVector.z += 1e-4;
      thirdVector.normalize();
      firstVector.crossVectors(up, thirdVector);
    }
    firstVector.normalize();
    secondVector.crossVectors(thirdVector, firstVector);
    elements[0] = firstVector.x; elements[4] = secondVector.x; elements[8] = thirdVector.x;
    elements[1] = firstVector.y; elements[5] = secondVector.y; elements[9] = thirdVector.y;
    elements[2] = firstVector.z; elements[6] = secondVector.z; elements[10] = thirdVector.z;
    return this;
  }

  getMaxScaleOnAxis(): number {
    const elements = this.elements;
    const scaleXSquared = elements[0] ** 2 + elements[1] ** 2 + elements[2] ** 2;
    const scaleYSquared = elements[4] ** 2 + elements[5] ** 2 + elements[6] ** 2;
    const scaleZSquared = elements[8] ** 2 + elements[9] ** 2 + elements[10] ** 2;
    return GameMath.sqrt(Math.max(scaleXSquared, scaleYSquared, scaleZSquared));
  }

  makeRotationX(theta: number): this { const c = GameMath.cos(theta), s = GameMath.sin(theta); return this.set(1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0, 0, 0, 0, 1); }
  makeRotationY(theta: number): this { const c = GameMath.cos(theta), s = GameMath.sin(theta); return this.set(c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 0, 0, 0, 1); }
  makeRotationZ(theta: number): this { const c = GameMath.cos(theta), s = GameMath.sin(theta); return this.set(c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1); }

  makeRotationAxis(axis: ThreeVector3Like, angle: number): this {
    const c = GameMath.cos(angle), s = GameMath.sin(angle), t = 1 - c, x = axis.x, y = axis.y, z = axis.z, tx = t * x, ty = t * y;
    return this.set(tx * x + c, tx * y - s * z, tx * z + s * y, 0, tx * y + s * z, ty * y + c, ty * z - s * x, 0, tx * z - s * y, ty * z + s * x, t * z * z + c, 0, 0, 0, 0, 1);
  }

  decompose(position: ThreeVector3Like, quaternion: QuaternionTarget, scale: ThreeVector3Like): this {
    const elements = this.elements;
    let scaleX = temporaryVector.set(elements[0], elements[1], elements[2]).length();
    const scaleY = temporaryVector.set(elements[4], elements[5], elements[6]).length();
    const scaleZ = temporaryVector.set(elements[8], elements[9], elements[10]).length();
    if (this.determinant() < 0) scaleX = -scaleX;
    position.x = elements[12]; position.y = elements[13]; position.z = elements[14];
    temporaryMatrix.copy(this);
    temporaryMatrix.elements[0] *= 1 / scaleX; temporaryMatrix.elements[1] *= 1 / scaleX; temporaryMatrix.elements[2] *= 1 / scaleX;
    temporaryMatrix.elements[4] *= 1 / scaleY; temporaryMatrix.elements[5] *= 1 / scaleY; temporaryMatrix.elements[6] *= 1 / scaleY;
    temporaryMatrix.elements[8] *= 1 / scaleZ; temporaryMatrix.elements[9] *= 1 / scaleZ; temporaryMatrix.elements[10] *= 1 / scaleZ;
    quaternion.setFromRotationMatrix(temporaryMatrix);
    scale.x = scaleX; scale.y = scaleY; scale.z = scaleZ;
    return this;
  }
}

const temporaryVector = new Matrix4Vector();
const firstVector = new Matrix4Vector();
const secondVector = new Matrix4Vector();
const thirdVector = new Matrix4Vector();
const temporaryMatrix = new Matrix4();
