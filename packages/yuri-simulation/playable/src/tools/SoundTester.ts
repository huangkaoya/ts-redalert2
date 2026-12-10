import { CompositeDisposable } from '../util/disposable/CompositeDisposable';
import { AudioBagFile } from '../data/AudioBagFile';
import { IdxFile } from '../data/IdxFile';
import { Engine } from '../engine/Engine';
import type { VirtualFileSystem } from '../data/vfs/VirtualFileSystem';
import type { WavFile } from '../data/WavFile';

interface SoundCollection {
  get(fileName: string): Pick<WavFile, 'getData'>;
}

let __export_SoundTester: typeof r;
class r {
  static sounds: SoundCollection;
  static audioBag: AudioBagFile;
  static listEl: HTMLDivElement;
  static disposables: CompositeDisposable;

  static async main(vfs: Pick<VirtualFileSystem, 'openFile' | 'addArchive'>, runtimeVars: unknown): Promise<void> {
    ((this.sounds = Engine.getSounds() as SoundCollection), (this.audioBag = new AudioBagFile()));
    const bagFile = vfs.openFile('audio.bag');
    const idxFile = vfs.openFile('audio.idx');
    (this.audioBag.fromVirtualFile(bagFile, new IdxFile(idxFile.stream)),
      vfs.addArchive(this.audioBag, 'audio.bag'),
      this.buildBrowser());
  }

  static selectSound(fileName: string): void {
    const audioContext = new AudioContext();
    const gain = audioContext.createGain();
    gain.gain.value = 0.5;
    const data = new Uint8Array(this.sounds.get(fileName).getData()).buffer;
    audioContext.decodeAudioData(
      data,
      (buffer) => {
        const source = audioContext.createBufferSource();
        ((source.buffer = buffer), source.connect(gain).connect(audioContext.destination), source.start(0));
      },
      (error) => console.log(error),
    );
  }

  static buildBrowser(): void {
    const element = (this.listEl = document.createElement('div'));
    ((element.style.position = 'absolute'),
      (element.style.right = '0'),
      (element.style.top = '0'),
      (element.style.height = '600px'),
      (element.style.width = '200px'),
      (element.style.overflowY = 'auto'),
      (element.style.padding = '5px'),
      (element.style.background = 'rgba(255, 255, 255, 0.5)'),
      (element.style.border = '1px black solid'),
      element.appendChild(document.createTextNode('Sound files:')));
    const files = this.audioBag.getFileList();
    (files.forEach((fileName) => {
      const link = document.createElement('a');
      ((link.style.display = 'block'),
        (link.textContent = fileName),
        link.setAttribute('href', 'javascript:;'),
        link.addEventListener('click', () => {
          r.selectSound(fileName);
        }),
        element.appendChild(link));
    }),
      document.body.appendChild(element));
  }

  static destroy(): void {
    (this.listEl.remove(), this.disposables.dispose());
  }
}
__export_SoundTester = r;
r.disposables = new CompositeDisposable();
export { __export_SoundTester as SoundTester };
