import { getPaceZone, paceMarkerFraction, PACE_SCALE_MAX_KG_PER_WEEK } from './pace-zone';

describe('getPaceZone', () => {
  it('reads zero, negative, and non-finite paces as none', () => {
    expect(getPaceZone(0)).toBe('none');
    expect(getPaceZone(-0.5)).toBe('none');
    expect(getPaceZone(NaN)).toBe('none');
    expect(getPaceZone(Infinity)).toBe('none');
  });

  it('classifies slow (up to 0.25 kg/week)', () => {
    expect(getPaceZone(0.1)).toBe('slow');
    expect(getPaceZone(0.25)).toBe('slow');
  });

  it('classifies comfortable (up to 0.75 kg/week)', () => {
    expect(getPaceZone(0.26)).toBe('comfortable');
    expect(getPaceZone(0.75)).toBe('comfortable');
  });

  it('classifies fast (up to the 1 kg/week safe cap)', () => {
    expect(getPaceZone(0.76)).toBe('fast');
    expect(getPaceZone(1)).toBe('fast');
  });

  it('classifies capped (beyond the safe cap)', () => {
    expect(getPaceZone(1.01)).toBe('capped');
    expect(getPaceZone(5)).toBe('capped');
  });
});

describe('paceMarkerFraction', () => {
  it('reads zero/negative/non-finite paces as 0', () => {
    expect(paceMarkerFraction(0)).toBe(0);
    expect(paceMarkerFraction(-1)).toBe(0);
    expect(paceMarkerFraction(NaN)).toBe(0);
  });

  it('scales linearly within the scale domain', () => {
    expect(paceMarkerFraction(PACE_SCALE_MAX_KG_PER_WEEK / 2)).toBeCloseTo(0.5);
  });

  it('clamps at 1 beyond the scale domain', () => {
    expect(paceMarkerFraction(PACE_SCALE_MAX_KG_PER_WEEK * 10)).toBe(1);
  });
});
