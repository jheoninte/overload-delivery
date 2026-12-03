import { FIXED_STEP } from './physics/sandbox';

export class FixedClock {
  private accumulator = 0;
  reset(): void { this.accumulator = 0; }
  advance(elapsed: number, step: () => void): number {
    // Discard suspended-tab time instead of delivering a burst of destructive physics.
    this.accumulator += Math.max(0, Math.min(elapsed, 0.1));
    let count = 0;
    while (this.accumulator + 1e-10 >= FIXED_STEP && count < 6) {
      step();
      this.accumulator = Math.max(0, this.accumulator - FIXED_STEP);
      count++;
    }
    return Math.min(1, this.accumulator / FIXED_STEP);
  }
}
