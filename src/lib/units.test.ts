import { cmToFeetInches, cmToInches, feetInchesToCm, flOzToMl, inchesToCm, kgToLb, lbToKg, mlToFlOz } from './units';

describe('kgToLb / lbToKg', () => {
  it('converts kg to lb using the exact kg-per-lb constant', () => {
    expect(kgToLb(10)).toBeCloseTo(22.046226218487757, 10);
  });

  it('round-trips kg -> lb -> kg', () => {
    expect(lbToKg(kgToLb(80))).toBeCloseTo(80, 10);
  });

  it('round-trips lb -> kg -> lb', () => {
    expect(kgToLb(lbToKg(154))).toBeCloseTo(154, 10);
  });
});

describe('cmToFeetInches', () => {
  it('converts a typical height', () => {
    // 170 / 2.54 = 66.929... total inches; floor(66.929/12) = 5 feet; round(66.929 - 60) = 7 inches
    expect(cmToFeetInches(170)).toEqual({ feet: 5, inches: 7 });
  });

  it('rolls 12 inches over into an extra foot', () => {
    // 181.61 / 2.54 = 71.5 total inches exactly; floor(71.5/12) = 5 feet; round(71.5-60) = round(11.5) = 12
    // the 12-inch result is normalized to the next foot instead of being reported as "5 ft 12 in"
    expect(cmToFeetInches(181.61)).toEqual({ feet: 6, inches: 0 });
  });
});

describe('feetInchesToCm', () => {
  it('converts feet and inches to centimeters', () => {
    expect(feetInchesToCm(5, 7)).toBeCloseTo(170.18, 10);
  });

  it('converts a whole number of feet with zero inches', () => {
    expect(feetInchesToCm(6, 0)).toBeCloseTo(182.88, 10);
  });
});

describe('cmToInches / inchesToCm', () => {
  it('converts a typical waist measurement', () => {
    expect(cmToInches(80)).toBeCloseTo(31.496062992125985, 10);
  });

  it('converts inches to centimeters', () => {
    expect(inchesToCm(31.5)).toBeCloseTo(80.01, 10);
  });

  it('round-trips cm -> in -> cm', () => {
    expect(inchesToCm(cmToInches(95))).toBeCloseTo(95, 10);
  });

  it('round-trips in -> cm -> in', () => {
    expect(cmToInches(inchesToCm(37))).toBeCloseTo(37, 10);
  });
});

describe('mlToFlOz / flOzToMl', () => {
  it('converts exactly 1 US fl oz worth of ml back to 1', () => {
    // 29.5735 ml is defined as exactly 1 US fl oz by the ML_PER_FL_OZ constant.
    expect(mlToFlOz(29.5735)).toBeCloseTo(1, 10);
  });

  it('converts 1 fl oz to exactly 29.5735 ml', () => {
    expect(flOzToMl(1)).toBe(29.5735);
  });

  it('round-trips ml -> fl oz -> ml', () => {
    expect(flOzToMl(mlToFlOz(750))).toBeCloseTo(750, 10);
  });

  it('round-trips fl oz -> ml -> fl oz', () => {
    expect(mlToFlOz(flOzToMl(16))).toBeCloseTo(16, 10);
  });
});
