// A glTF loader whose downloads wait in the one queue of render/stream.ts (owner 2026-12: on a slow line animals, great
// foes, weapons and statues went round the queue and took the line from your own body). `prio` as there: lower first.
import { GLTFLoader, MeshoptDecoder, type GLTF } from 'three-stdlib';
import { fetchBytes } from './stream';

export class QLoader extends GLTFLoader {
  constructor(private prio: () => number) {
    super();
    this.setMeshoptDecoder(typeof MeshoptDecoder === 'function' ? (MeshoptDecoder as any)() : MeshoptDecoder);
  }
  get(url: string): Promise<GLTF> {
    return fetchBytes(url, this.prio).then((buf) => this.parseAsync(buf, '') as Promise<GLTF>);
  }
  override load(url: string, ok: (g: GLTF) => void, _p?: (e: ProgressEvent) => void, bad?: (e: any) => void) {
    this.get(url).then(ok).catch((e) => (bad ? bad(e) : console.warn('[tq2] model', url, e)));
  }
  override loadAsync(url: string) {
    return this.get(url);
  }
}
