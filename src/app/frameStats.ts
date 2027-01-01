/** Frame rate and slowest frame of the last second or so. */
export class FrameStats {
  fps = 0;
  slowest = 0;
  private frames = 0;
  private sum = 0;
  private max = 0;

  /** Returns true when new numbers are ready. */
  add(ms: number): boolean {
    this.frames++;
    this.sum += ms;
    this.max = Math.max(this.max, ms);
    if (this.sum < 1000) return false;
    this.fps = Math.round((this.frames * 1000) / this.sum);
    this.slowest = Math.round(this.max);
    this.frames = this.sum = this.max = 0;
    return true;
  }
}
