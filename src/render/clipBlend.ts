import * as THREE from 'three';

// A mixer keys its actions by clip UUID. Repeating a strike while its first
// action still has weight must not rewind that action. Share the track data.
const alternate = new WeakMap<THREE.AnimationClip, THREE.AnimationClip>();

/** Crossfade from the actual pose, even if a hit or a dodge interrupts the previous crossfade.
 * Bind the tracks for a move only when this actor uses it and retire zero-weight actions. */
export class ClipBlend {
  private readonly mixer: THREE.AnimationMixer;
  private readonly active = new Map<THREE.AnimationAction, number>();
  private duration = 0;
  private elapsed = 0;
  current?: THREE.AnimationAction;

  constructor(root: THREE.Object3D) {
    this.mixer = new THREE.AnimationMixer(root);
  }

  play(clip: THREE.AnimationClip, loop: boolean, speed: number, fade: number) {
    let next = this.mixer.clipAction(clip);
    if (!loop && this.active.has(next)) {
      let second = alternate.get(clip);
      if (!second) {
        second = new THREE.AnimationClip(clip.name, clip.duration, clip.tracks, clip.blendMode);
        alternate.set(clip, second);
      }
      const other = this.mixer.clipAction(second);
      if (!this.active.has(other) || other.getEffectiveWeight() <= next.getEffectiveWeight()) next = other;
    }
    // When movement resumes before its fade has ended, keep the footfall phase.
    const phase = loop && this.active.has(next) ? next.time : 0;
    for (const action of this.active.keys()) this.active.set(action, action.getEffectiveWeight());
    if (!this.active.has(next)) this.active.set(next, this.current ? 0 : 1);
    next.reset().setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    next.time = phase;
    next.clampWhenFinished = !loop;
    next.setEffectiveTimeScale(speed).setEffectiveWeight(this.active.get(next)!).play();
    this.duration = this.current ? fade : 0;
    this.elapsed = 0;
    this.current = next;
    return next;
  }

  update(dt: number) {
    if (this.active.size > 1) {
      this.elapsed += dt;
      const mix = this.duration > 0 ? THREE.MathUtils.smoothstep(this.elapsed, 0, this.duration) : 1;
      for (const [action, weight] of this.active) {
        if (mix >= 1 && action !== this.current) {
          action.stop();
          this.active.delete(action);
        } else {
          action.setEffectiveWeight(THREE.MathUtils.lerp(weight, action === this.current ? 1 : 0, mix));
        }
      }
    }
    this.mixer.update(dt);
  }
}
