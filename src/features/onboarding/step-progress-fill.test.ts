import { segmentFill } from './step-progress-fill';

describe('segmentFill', () => {
  it('marks every segment before the current step as fully passed', () => {
    expect(segmentFill(0, 3)).toBe(1);
    expect(segmentFill(1, 3)).toBe(1);
  });

  it('marks the current step itself as filled at rest (its own "0 -> 1" fill-in is a separate, animated concern in StepProgress, not this target)', () => {
    expect(segmentFill(2, 3)).toBe(1);
  });

  it('does not mark future steps as passed', () => {
    expect(segmentFill(3, 3)).toBe(0);
    expect(segmentFill(4, 3)).toBe(0);
  });

  it('fills only the first segment on the first step', () => {
    expect(segmentFill(0, 1)).toBe(1);
    expect(segmentFill(1, 1)).toBe(0);
  });
});
