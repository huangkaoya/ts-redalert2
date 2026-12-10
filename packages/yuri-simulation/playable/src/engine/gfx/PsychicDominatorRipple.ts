import type { RendererViewport, WebGlRenderer } from './RendererTypes';

const VERTEX_SHADER = `
  varying vec2 sampleUv;
  void main() {
    sampleUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  uniform sampler2D battlefield;
  uniform vec2 viewportSize;
  uniform vec2 center;
  uniform float frame;
  uniform float zoom;
  varying vec2 sampleUv;
  void main() {
    vec2 offset = (sampleUv * viewportSize - center) / zoom;
    float d = length(vec2(offset.x, offset.y * 2.0));
    float advance = frame * 7.1125;
    if (d < -57.0 + advance * 1.2 || d > min(256.0, advance)) discard;
    float wave = sin((d - advance + 38.0) * 0.11) * 3.5 + 3.0;
    float displacement = floor(wave / (d / 51.0 + 1.0) + 0.5) * 2.0;
    gl_FragColor = texture2D(battlefield, sampleUv + vec2(0.0, -displacement * zoom / viewportSize.y));
  }
`;

type FramebufferTexture = { dispose(): void; needsUpdate: boolean };
type RippleUniforms = {
  battlefield: { value: FramebufferTexture | null };
  viewportSize: { value: ThreeVector2Like };
  center: { value: ThreeVector2Like };
  frame: { value: number };
  zoom: { value: number };
};

const ThreeRuntime = THREE as typeof THREE & {
  DataTexture: new (data: null, width: number, height: number) => FramebufferTexture;
  ShaderMaterial: new (params: {
    uniforms: RippleUniforms;
    depthTest: boolean;
    depthWrite: boolean;
    vertexShader: string;
    fragmentShader: string;
  }) => ThreeMaterialLike;
};

/** Distorts only the drawn battlefield, before the HUD scene is rendered. */
export class PsychicDominatorRipple {
  private strike?: { position: ThreeVector3Like; tick: number };
  private surface?: {
    scene: ThreeSceneLike;
    camera: ThreeOrthographicCameraLike;
    geometry: ThreeBufferGeometryLike;
    material: ThreeMaterialLike;
    uniforms: RippleUniforms;
    width: number;
    height: number;
  };

  constructor(
    private readonly getCurrentTick: () => number,
    private readonly getZoom: () => number,
    private readonly project: (position: ThreeVector3Like) => Point2,
  ) {}

  start(position: ThreeVector3Like): void {
    this.strike = { position, tick: this.getCurrentTick() };
  }

  render(renderer: WebGlRenderer, viewport: RendererViewport, pixelRatio: number): void {
    if (!this.strike || !renderer.copyFramebufferToTexture) return;
    const frame = this.getCurrentTick() - this.strike.tick;
    // Native 0x0053D330 produces an empty ring from frame 36 onward.
    if (frame >= 36) { this.dispose(); return; }
    const point = this.project(this.strike.position);
    const x = point.x - viewport.x;
    const y = point.y - viewport.y;
    const width = Math.floor(viewport.width * pixelRatio);
    const height = Math.floor(viewport.height * pixelRatio);
    if (width < 1 || height < 1 || x < 0 || x >= viewport.width || y < 0 || y >= viewport.height) return;
    const surface = this.surface ??= this.createSurface();
    const uniforms = surface.uniforms;
    if (width !== surface.width || height !== surface.height) {
      uniforms.battlefield.value?.dispose();
      const texture = new ThreeRuntime.DataTexture(null, width, height);
      texture.needsUpdate = true;
      uniforms.battlefield.value = texture;
      surface.width = width;
      surface.height = height;
    }
    uniforms.viewportSize.value.set(viewport.width, viewport.height);
    uniforms.center.value.set(x, viewport.height - y);
    uniforms.frame.value = frame;
    uniforms.zoom.value = this.getZoom();
    renderer.copyFramebufferToTexture(
      new THREE.Vector2(Math.floor(viewport.x * pixelRatio), Math.floor(viewport.y * pixelRatio)),
      uniforms.battlefield.value,
    );
    renderer.render(surface.scene, surface.camera);
  }

  dispose(): void {
    this.strike = undefined;
    this.surface?.uniforms.battlefield.value?.dispose();
    this.surface?.geometry.dispose();
    this.surface?.material.dispose();
    this.surface = undefined;
  }

  private createSurface(): NonNullable<PsychicDominatorRipple['surface']> {
    const uniforms: RippleUniforms = {
      battlefield: { value: null },
      viewportSize: { value: new THREE.Vector2() },
      center: { value: new THREE.Vector2() },
      frame: { value: 0 },
      zoom: { value: 1 },
    };
    const geometry = new THREE.PlaneBufferGeometry(2, 2);
    const material = new ThreeRuntime.ShaderMaterial({
      uniforms,
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      depthTest: false,
      depthWrite: false,
    });
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.name = 'fx_psychic_dominator_ripple';
    scene.add(mesh);
    return { scene, camera, geometry, material, uniforms, width: 0, height: 0 };
  }
}
