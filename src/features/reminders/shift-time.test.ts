import { shiftTime } from './shift-time';

describe('shiftTime', () => {
  it('wraps forward past midnight', () => {
    expect(shiftTime({ hour: 23, minute: 50 }, 15)).toEqual({ hour: 0, minute: 5 });
  });

  it('wraps backward past midnight', () => {
    expect(shiftTime({ hour: 0, minute: 5 }, -15)).toEqual({ hour: 23, minute: 50 });
  });

  it('returns the same time for a zero delta', () => {
    expect(shiftTime({ hour: 10, minute: 0 }, 0)).toEqual({ hour: 10, minute: 0 });
  });

  it('wraps across more than one full day backward', () => {
    // 10:00 - 1500min = -900min from midnight -> -900 mod 1440 = 540 -> 09:00
    expect(shiftTime({ hour: 10, minute: 0 }, -1500)).toEqual({ hour: 9, minute: 0 });
  });

  it('wraps across more than one full day forward', () => {
    expect(shiftTime({ hour: 10, minute: 0 }, 1500)).toEqual({ hour: 11, minute: 0 });
  });
});
