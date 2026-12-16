// One renderer per battle. Do not change the active scene under cached meshes.
export let plyEnabled = false;

export function setPlyEnabled(enabled: boolean): void {
    plyEnabled = enabled;
}
