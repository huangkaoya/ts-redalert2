import { ImageLoader, LinearFilter, LinearMipmapLinearFilter, NearestFilter, Texture } from 'three';

const sources = {
    foliage: new URL('./art/foliage.png', import.meta.url).href,
    minerals: new URL('./art/minerals.png', import.meta.url).href,
};
type Atlas = keyof typeof sources;
const images = new Map<Atlas, HTMLImageElement>();

// Only decode these small, local PNGs while loading a pixel-art game. A failed
// download leaves the corresponding layer on the original SHP renderer.
export async function loadPixelAtlases(loader: Pick<ImageLoader, 'loadAsync'> = new ImageLoader()): Promise<void> {
    await Promise.all((Object.keys(sources) as Atlas[]).map(async name => {
        if (images.has(name)) return;
        try {
            images.set(name, await loader.loadAsync(sources[name]));
        } catch (error) {
            console.warn(`Using original sprites for ${name}`, error);
        }
    }));
}

export function hasAtlas(name: Atlas): boolean {
    return images.has(name);
}

// The shaders use display-space colors. Only cache the decoded images, so each
// scene can release its GPU textures independently on disposal.
export function createAtlas(name: Atlas): Texture {
    const texture = new Texture(images.get(name));
    const ore = name === 'minerals';
    texture.flipY = !ore;
    texture.premultiplyAlpha = ore;
    texture.generateMipmaps = ore;
    texture.minFilter = ore ? LinearMipmapLinearFilter : NearestFilter;
    texture.magFilter = ore ? LinearFilter : NearestFilter;
    texture.needsUpdate = true;
    return texture;
}
