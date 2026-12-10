import type { RendererViewport, WebGlRenderer } from './RendererTypes';

export type ChronoScreenFrame = { phase: 'source' | 'white' | 'destination'; step: number; duration: number };

type FramebufferTexture = { dispose(): void; needsUpdate: boolean };
const ThreeRuntime = THREE as typeof THREE & {
  DataTexture: new (data: null, width: number, height: number) => FramebufferTexture;
  ShaderMaterial: new (parameters: object) => ThreeMaterialLike;
};

const vertexShader = `
  varying vec2 sampleUv;
  void main() {
    sampleUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// ChronoScreenEffect 0x53BBA0: rotate the retained view by radial distance,
// then interpolate its RGB565 components towards white.
const fragmentShader = `
  uniform sampler2D battlefield;
  uniform vec2 extent;
  uniform float amplitude;
  uniform float weight;
  varying vec2 sampleUv;
  void main() {
    if (weight < 0.0) {
      gl_FragColor = vec4(1.0);
      return;
    }
    vec2 centre = floor(extent * 0.5);
    vec2 local = floor(sampleUv * extent) - centre;
    float radial = (1.0 - dot(local, local) / max(1.0, dot(centre, centre))) * 5.0;
    float angle = radial * radial * amplitude;
    float sine = sin(angle);
    float cosine = cos(angle);
    vec2 rotated = vec2(cosine * local.x - sine * local.y, sine * local.x + cosine * local.y);
    vec2 reflected = rotated + centre;
    vec2 samplePoint = floor(clamp(reflected, vec2(0.0), extent - vec2(1.0))) + vec2(0.5);
    vec3 bytes = floor(texture2D(battlefield, samplePoint / extent).rgb * 255.0 + 0.5);
    vec3 components = floor(bytes / vec3(8.0, 4.0, 8.0));
    vec3 maximum = vec3(31.0, 63.0, 31.0);
    gl_FragColor = vec4((components + floor((maximum - components) * weight / 256.0)) / maximum, 1.0);
  }
`;

export class ChronoScreenEffect {
  private readonly uniforms = {
    battlefield: { value: null as FramebufferTexture | null },
    extent: { value: new THREE.Vector2() },
    amplitude: { value: 0 },
    weight: { value: 0 },
  };
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  private readonly geometry = new THREE.PlaneBufferGeometry(2, 2);
  private readonly material = new ThreeRuntime.ShaderMaterial({
    uniforms: this.uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false,
  });
  private captured?: ChronoScreenFrame['phase'];

  constructor() {
    const mesh = new THREE.Mesh(this.geometry, this.material);
    mesh.frustumCulled = false;
    mesh.name = 'fx_chrono_screen';
    this.scene.add(mesh);
  }

  render(renderer: WebGlRenderer, viewport: RendererViewport, pixelRatio: number, frame: ChronoScreenFrame | undefined): void {
    if (!frame || !renderer.copyFramebufferToTexture) {
      this.releaseSnapshot();
      return;
    }
    const width = Math.floor(viewport.width * pixelRatio);
    const height = Math.floor(viewport.height * pixelRatio);
    if (width < 1 || height < 1) return;
    const { battlefield, extent, weight, amplitude } = this.uniforms;
    if (!battlefield.value || extent.value.x !== width || extent.value.y !== height) {
      this.releaseSnapshot();
      battlefield.value = new ThreeRuntime.DataTexture(null, width, height);
      battlefield.value.needsUpdate = true;
      extent.value.set(width, height);
    }
    if (this.captured !== frame.phase && frame.phase !== 'white') {
      renderer.copyFramebufferToTexture(
        new THREE.Vector2(Math.floor(viewport.x * pixelRatio), Math.floor(viewport.y * pixelRatio)),
        battlefield.value,
      );
      this.captured = frame.phase;
    }
    weight.value = frame.phase === 'white' ? -1 : Math.trunc(frame.step * 255 / frame.duration);
    amplitude.value = 0.001 * frame.step * (frame.step + 1);
    renderer.render(this.scene, this.camera);
  }

  private releaseSnapshot(): void {
    this.uniforms.battlefield.value?.dispose();
    this.uniforms.battlefield.value = null;
    this.captured = undefined;
  }

  dispose(): void {
    this.releaseSnapshot();
    this.material.dispose();
    this.geometry.dispose();
  }
}
