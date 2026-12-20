import { resolveFieldErrorVisibility } from './field-error-visibility';

describe('resolveFieldErrorVisibility', () => {
  it('shows the current error when not focused', () => {
    expect(resolveFieldErrorVisibility(undefined, 'bad', false)).toBe('bad');
  });

  it('hides a cleared error when not focused', () => {
    expect(resolveFieldErrorVisibility('bad', undefined, false)).toBeUndefined();
  });

  it('keeps a previously-shown error frozen while focused, even if the error clears', () => {
    expect(resolveFieldErrorVisibility('bad', undefined, true)).toBe('bad');
  });

  it('keeps a previously-hidden error frozen while focused, even if a new error appears', () => {
    expect(resolveFieldErrorVisibility(undefined, 'bad', true)).toBeUndefined();
  });

  it('does not flip to a newer error text while focused', () => {
    expect(resolveFieldErrorVisibility('too young', 'too old', true)).toBe('too young');
  });
});
