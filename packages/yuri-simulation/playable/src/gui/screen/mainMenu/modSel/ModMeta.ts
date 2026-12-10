import { IniFile } from '../../../../data/IniFile';
import type { IniSection } from '../../../../data/IniSection';
import * as ModManagerModule from './ModManager';

let __export_ModMeta: typeof i;
class i {
  id!: string;
  name!: string;
  supported: boolean;
  description: string | undefined;
  authors: string[] | undefined;
  website: string | undefined;
  version: string | undefined;
  download: string | undefined;
  downloadSize: number | undefined;
  manualDownload: boolean;

  constructor() {
    ((this.supported = !1), (this.manualDownload = !1));
  }
  fromIniFile(e: IniFile): this {
    var t = e.getSection('General');
    if (!t) throw new Error('Mod meta missing [General] section');
    return (this.fromIniSection(t), this);
  }
  fromJson(value: unknown): this {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Mod meta is missing');
    const record = value as Record<string, unknown>;
    const id = typeof record.id === 'string' ? record.id : typeof record.ID === 'string' ? record.ID : '';
    const name = typeof record.name === 'string' ? record.name : typeof record.Name === 'string' ? record.Name : '';
    if (!id) throw new Error('Mod meta missing ID');
    if (!id.match(ModManagerModule.ModManager.modIdRegex)) {
      throw new Error(
        `Mod meta has invalid ID "${id}". ` + 'ID must contain only alphanumeric characters, dash (-) or underscore (_)',
      );
    }
    if (!name) throw new Error('Mod meta missing Name');
    this.id = id;
    this.name = name;
    this.supported = true;
    this.description = optionalModString(record.description ?? record.Description);
    const authors = record.authors ?? record.author ?? record.Author;
    if (Array.isArray(authors)) {
      this.authors = authors.filter((entry): entry is string => typeof entry === 'string' && entry.length > 0);
    } else if (typeof authors === 'string' && authors.length) {
      this.authors = [authors];
    }
    const website = optionalModString(record.website ?? record.Website);
    if (website) {
      if (/^https?:\/\//.test(website)) this.website = website;
      else console.warn(`Invalid mod meta website "${website}"`);
    }
    this.version = optionalModString(record.version ?? record.Version);
    this.download = optionalModString(record.download ?? record.Download);
    const downloadSize = record.downloadSize ?? record.DownloadSize;
    this.downloadSize = typeof downloadSize === 'number' && downloadSize > 0 ? downloadSize : undefined;
    this.manualDownload = record.manualDownload === true || record.ManualDownload === true;
    return this;
  }
  fromIniSection(e: IniSection): this {
    let t = e.getString('ID');
    var i: string | string[] | undefined = e.getString('Name');
    if (!t) throw new Error('Mod meta missing ID');
    if (!t.match(ModManagerModule.ModManager.modIdRegex))
      throw new Error(
        `Mod meta has invalid ID "${t}". ` + 'ID must contain only alphanumeric characters, dash (-) or underscore (_)',
      );
    if (!i) throw new Error('Mod meta missing Name');
    ((this.id = t), (this.name = i), (this.supported = !0), (this.description = e.getString('Description') || void 0));
    i = e.get('Author');
    i && (this.authors = Array.isArray(i) ? i : [i]);
    let r = e.getString('Website');
    return (
      r && (r.match(/^https?:\/\//) ? (this.website = r) : console.warn(`Invalid mod meta website "${r}"`)),
      (this.version = e.getString('Version') || void 0),
      (this.download = e.getString('Download') || void 0),
      (this.downloadSize = e.getNumber('DownloadSize') || void 0),
      (this.manualDownload = e.getBool('ManualDownload')),
      this
    );
  }
  clone(): i {
    let e = new i();
    return (
      (e.id = this.id),
      (e.name = this.name),
      (e.supported = this.supported),
      (e.description = this.description),
      (e.authors = this.authors?.slice()),
      (e.website = this.website),
      (e.version = this.version),
      (e.download = this.download),
      (e.downloadSize = this.downloadSize),
      (e.manualDownload = this.manualDownload),
      e
    );
  }
}
function optionalModString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length ? value.trim() : undefined;
}

__export_ModMeta = i;
export type ModMeta = i;
export { __export_ModMeta as ModMeta };
