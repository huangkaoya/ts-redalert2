import {
  RaceThree as T,
  type RaceMaterial,
  type RaceMaterialParameters,
} from "./RaceGraphics";
import type { RaceTextures } from "./RaceTextures";

export class RaceEnvironmentMaterials {
  readonly time = { value: 0 };
  readonly terrain: RaceMaterial;
  readonly rock: RaceMaterial;
  readonly foliage: RaceMaterial;
  readonly grass: RaceMaterial;
  readonly water: RaceMaterial;
  readonly structure: RaceMaterial;
  readonly sky: RaceMaterial;
  private readonly owned: RaceMaterial[] = [];

  constructor(textures: RaceTextures, high: boolean, snow: boolean) {
    const standard = (parameters: RaceMaterialParameters) => {
      const material = new T.MeshStandardMaterial({
        ...parameters,
        defines: { RACE_DETAIL: high ? 1 : 0, RACE_SNOW: snow ? 1 : 0 },
      });
      this.owned.push(material);
      return material;
    };
    textures.setDetail(high);
    this.structure = standard({
      vertexColors: T.VertexColors,
      roughness: 0.72,
      metalness: 0.12,
    });
    this.terrain = standard({
      vertexColors: T.VertexColors,
      roughness: 0.94,
      side: T.DoubleSide,
      map: textures.grass,
      ...(high ? { bumpMap: textures.granite, bumpScale: 0.028 } : {}),
    });
    this.terrain.onBeforeCompile = (shader) => {
      shader.uniforms.raceGranite = { value: textures.granite };
      shader.vertexShader = `attribute vec2 surface; varying vec2 vRaceSurface; varying vec3 vRacePosition; varying vec3 vRaceNormal;\n${shader.vertexShader}`;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvRaceSurface=surface; vRacePosition=position; vRaceNormal=normal;",
      );
      shader.fragmentShader = `uniform sampler2D raceGranite; varying vec2 vRaceSurface; varying vec3 vRacePosition; varying vec3 vRaceNormal;\n${shader.fragmentShader}`;
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
        vec3 grassTex = texture2D(map, vRacePosition.xz * 0.65).rgb;
        vec3 weights = pow(abs(normalize(vRaceNormal)),vec3(4.0));
        weights /= max(0.001, weights.x+weights.y+weights.z);
        vec3 stoneTex = texture2D(raceGranite,vRacePosition.xz*0.52).rgb;
        #if RACE_DETAIL == 1
          stoneTex = stoneTex*weights.y + texture2D(raceGranite,vRacePosition.zy*0.52).rgb*weights.x + texture2D(raceGranite,vRacePosition.xy*0.52).rgb*weights.z;
        #endif
        float broad = sin(vRacePosition.x*0.18+sin(vRacePosition.z*0.13))*sin(vRacePosition.z*0.21)*0.035;
        vec3 meadow = grassTex * vec3(0.86,1.06,0.75) * 1.27 + broad;
        #if RACE_SNOW == 1
          float grain = dot(stoneTex,vec3(0.333));
          meadow = vec3(0.66,0.76,0.81) + grain*0.19 + broad;
        #endif
        vec3 gravel = stoneTex * vec3(0.45,0.46,0.43);
        vec3 stone = stoneTex * vec3(0.91,0.90,0.84);
        #if RACE_SNOW == 1
          stone = mix(stone,vec3(0.76,0.84,0.86),smoothstep(0.25,0.85,vRaceNormal.y)*0.72);
        #endif
        vec3 ground = mix(meadow,gravel,smoothstep(0.12,0.86,vRaceSurface.x));
        ground = mix(ground,stone,vRaceSurface.y);
        diffuseColor.rgb = ground * mix(vec3(1.0),vColor,0.12);
      `,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        "",
      );
      if (high)
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <normal_fragment_maps>",
          `
        float relief = mix(dot(grassTex,vec3(0.333)),dot(stoneTex,vec3(0.333)),max(vRaceSurface.x,vRaceSurface.y));
        normal = perturbNormalArb(-vViewPosition,normal,vec2(dFdx(relief),dFdy(relief))*0.032);
      `,
        );
    };
    this.rock = standard({
      map: textures.granite,
      ...(high ? { bumpMap: textures.granite, bumpScale: 0.07 } : {}),
      vertexColors: T.VertexColors,
      roughness: 0.92,
    });
    this.rock.onBeforeCompile = (shader) => {
      shader.vertexShader =
        `varying vec3 vRacePosition; varying vec3 vRaceNormal;\n${shader.vertexShader}`.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvRacePosition=position; vRaceNormal=normal;",
        );
      shader.fragmentShader =
        `varying vec3 vRacePosition; varying vec3 vRaceNormal;\n${shader.fragmentShader}`.replace(
          "#include <map_fragment>",
          `
        vec3 w=pow(abs(normalize(vRaceNormal)),vec3(4.0)); w/=w.x+w.y+w.z;
        vec3 stone=texture2D(map,vRacePosition.xz*1.3).rgb*w.y+texture2D(map,vRacePosition.xy*1.3).rgb*w.z+texture2D(map,vRacePosition.zy*1.3).rgb*w.x;
        #if RACE_SNOW == 1
          stone=mix(stone,vec3(0.84,0.9,0.92),smoothstep(0.36,0.88,vRaceNormal.y)*0.86);
        #endif
        diffuseColor.rgb *= stone;
      `,
        );
      if (high)
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <normal_fragment_maps>",
          "normal=perturbNormalArb(-vViewPosition,normal,vec2(dFdx(stone.r),dFdy(stone.r))*0.04);",
        );
    };
    this.foliage = standard({
      map: textures.spruce,
      alphaTest: 0.34,
      side: T.DoubleSide,
      vertexColors: T.VertexColors,
      roughness: 0.95,
    });
    this.foliage.onBeforeCompile = (shader) => {
      shader.uniforms.raceTime = this.time;
      shader.vertexShader =
        `uniform float raceTime;\n${shader.vertexShader}`.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
        #if RACE_DETAIL == 1
          float wind=sin(position.x*1.7+position.z*1.2+raceTime*1.2)*0.017+sin(position.z*3.1+raceTime*2.3)*0.009;
          transformed.x += wind*uv.y*uv.y; transformed.z+=wind*uv.y*0.5;
        #endif
      `,
        );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        diffuseColor.rgb *= 1.65;
        #if RACE_SNOW == 1
          float frost=smoothstep(0.57,0.95,texture2D(map,vUv).g*1.8+sin(vUv.x*37.0)*0.08);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.69,0.8,0.81),frost*0.68);
        #endif
      `,
      );
    };
    this.grass = standard({
      vertexColors: T.VertexColors,
      side: T.DoubleSide,
      roughness: 1,
    });
    this.grass.onBeforeCompile = (shader) => {
      shader.uniforms.raceTime = this.time;
      shader.vertexShader =
        `uniform float raceTime;\n${shader.vertexShader}`.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
        transformed.x+=sin(position.x*2.1+position.z+raceTime*1.8)*uv.y*0.045;
      `,
        );
    };
    this.water = standard({
      color: 0xffffff,
      roughness: 0.36,
      metalness: 0.06,
      side: T.DoubleSide,
    });
    this.water.onBeforeCompile = (shader) => {
      shader.uniforms.raceTime = this.time;
      shader.vertexShader =
        `uniform float raceTime; attribute float shore; varying float vRaceShore; varying vec3 vRacePosition;\n${shader.vertexShader}`.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
        float coastal=smoothstep(0.0,1.4,shore);
        transformed.y += coastal*(sin(position.x*1.8+position.z*0.6+raceTime*1.2)*0.024+sin(position.z*2.5-raceTime*0.9)*0.014);
        vRaceShore=shore; vRacePosition=transformed;
      `,
        );
      shader.fragmentShader = `uniform float raceTime; varying float vRaceShore; varying vec3 vRacePosition;\n${shader.fragmentShader}`;
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `
        float wx=vRacePosition.x, wz=vRacePosition.z;
        float dx=0.0432*cos(wx*1.8+wz*0.6+raceTime*1.2);
        float dz=0.0144*cos(wx*1.8+wz*0.6+raceTime*1.2)+0.035*cos(wz*2.5-raceTime*0.9);
        #if RACE_DETAIL == 1
          dx+=0.028*cos(wx*9.0+wz*5.0+raceTime*2.4+sin(wz*4.0))+0.017*sin(wx*16.0-wz*8.0-raceTime*1.8);
          dz+=0.018*cos(wx*9.0+wz*5.0+raceTime*2.4+sin(wz*4.0))-0.009*sin(wx*16.0-wz*8.0-raceTime*1.8);
        #endif
        vec3 worldN=normalize(vec3(-dx,1.0,-dz));
        normal=normalize(mat3(viewMatrix)*worldN);
        float fresnel=pow(1.0-max(0.0,dot(normal,normalize(vViewPosition))),4.0);
        vec3 deep=vec3(0.035,0.19,0.25), shallow=vec3(0.13,0.39,0.40);
        vec3 body=mix(shallow,deep,smoothstep(0.1,4.0,vRaceShore));
        vec3 reflectedSky=mix(vec3(0.53,0.70,0.78),vec3(0.78,0.86,0.88),smoothstep(-0.1,0.4,worldN.z));
        diffuseColor.rgb=mix(body,reflectedSky,fresnel*0.72);
        #if RACE_DETAIL == 1
          float shoreWave=sin(vRaceShore*16.0-raceTime*1.7+sin(wx*3.0+wz*2.0))*0.5+0.5;
          float foam=(1.0-smoothstep(0.1,0.85,vRaceShore))*smoothstep(0.56,0.86,shoreWave);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.74,0.85,0.83),foam*0.7);
          totalEmissiveRadiance+=vec3(0.10,0.13,0.14)*fresnel;
        #endif
      `,
      );
    };
    this.sky = new T.MeshBasicMaterial({
      side: T.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.owned.push(this.sky);
    this.sky.onBeforeCompile = (shader) => {
      shader.vertexShader =
        `varying vec3 vSky;\n${shader.vertexShader}`.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvSky=position;",
        );
      shader.fragmentShader =
        `varying vec3 vSky;\n${shader.fragmentShader}`.replace(
          "#include <color_fragment>",
          `
        vec3 dir=normalize(vSky);
        vec3 sky=mix(vec3(0.68,0.80,0.84),vec3(0.28,0.52,0.68),pow(max(0.0,dir.y),0.65));
        float glow=pow(max(0.0,dot(dir,normalize(vec3(-24.0,38.0,18.0)))),40.0);
        sky+=vec3(0.30,0.22,0.11)*glow;
        float haze=sin(dir.x*29.0+sin(dir.z*16.0))*sin(dir.z*32.0+dir.y*12.0)*0.5+0.5;

        diffuseColor.rgb=sky;
      `,
        );
    };
  }
  dispose(): void {
    for (const material of this.owned) material.dispose();
  }
}
