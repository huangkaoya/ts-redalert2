import { EventDispatcher, type EventLike } from '../../util/event';
import { ChannelType } from './ChannelType';

let __export_Mixer: typeof r;
class r {
  volumes: Map<ChannelType, number>;
  mutes: Map<ChannelType, boolean>;
  private readonly temporaryMutes = new Map<ChannelType, number>();
  _onVolumeChange: EventDispatcher<ChannelType, r>;
  constructor() { ((this.volumes = new Map()), (this.mutes = new Map()), (this._onVolumeChange = new EventDispatcher())); }
  get onVolumeChange(): EventLike<ChannelType, r> { return this._onVolumeChange.asEvent(); }
  setVolume(channel: ChannelType, volume: number): void { this.getVolume(channel) !== volume && (this.volumes.set(channel, volume), this._onVolumeChange.dispatch(this, channel)); }
  getVolume(channel: ChannelType): number { return this.volumes.get(channel) ?? 1; }
  setMuted(channel: ChannelType, muted: boolean): void { (this.mutes.set(channel, muted), this._onVolumeChange.dispatch(this, channel)); }
  isMuted(channel: ChannelType): boolean {
    return !!this.mutes.get(channel) || this.temporaryMutes.has(channel);
  }
  muteTemporarily(channels: readonly ChannelType[]): () => void {
    const update = (channel: ChannelType, delta: number): void => {
      const wasMuted = this.isMuted(channel);
      const count = (this.temporaryMutes.get(channel) ?? 0) + delta;
      if (count) this.temporaryMutes.set(channel, count);
      else this.temporaryMutes.delete(channel);
      if (this.isMuted(channel) !== wasMuted) this._onVolumeChange.dispatch(this, channel);
    };
    channels.forEach(channel => update(channel, 1));
    let released = false;
    return () => {
      if (released) return;
      released = true;
      channels.forEach(channel => update(channel, -1));
    };
  }
  serialize(): string { return [...this.volumes.entries()].map(([channel, volume]) => channel + ',' + volume).join(';'); }
  unserialize(serialized: string): this { return ((this.volumes = new Map(serialized.split(';').map((entry) => entry.split(',').map(Number) as [ChannelType, number]))), this); }
}
__export_Mixer = r;
export { __export_Mixer as Mixer };
