import { buildWaterView } from './water-view';

describe('buildWaterView', () => {
  it('metric with a custom water goal: no conversion, raw ml sums', () => {
    const view = buildWaterView(
      { units_preference: 'metric', water_goal_ml: 2500, weight_kg: 70 },
      [{ amount_ml: 300 }, { amount_ml: 200 }]
    );
    expect(view).toEqual({
      isImperial: false,
      totalMl: 500,
      goalMl: 2500,
      consumedDisplay: 500,
      goalDisplay: 2500,
      unitLabel: 'ml',
      quickAmounts: [
        { displayValue: 250, amountMl: 250 },
        { displayValue: 500, amountMl: 500 },
      ],
    });
  });

  it('metric with an empty entry list and an auto (weight-derived) goal', () => {
    const view = buildWaterView({ units_preference: 'metric', water_goal_ml: null, weight_kg: 50 }, []);
    // getDefaultWaterGoalMl(50) = round(50*33/50)*50 = round(33)*50 = 1650
    expect(view.totalMl).toBe(0);
    expect(view.consumedDisplay).toBe(0);
    expect(view.goalMl).toBe(1650);
    expect(view.goalDisplay).toBe(1650);
    expect(view.isImperial).toBe(false);
  });

  it('imperial: converts totals and goal to rounded fl oz and uses the imperial quick-add list', () => {
    const view = buildWaterView(
      { units_preference: 'imperial', water_goal_ml: 2000, weight_kg: 70 },
      [{ amount_ml: 830 }]
    );
    expect(view).toEqual({
      isImperial: true,
      totalMl: 830,
      goalMl: 2000,
      consumedDisplay: 28, // round(830 / 29.5735) = round(28.0623...) = 28
      goalDisplay: 68, // round(2000 / 29.5735) = round(67.6604...) = 68
      unitLabel: 'fl oz',
      quickAmounts: [
        { displayValue: 8, amountMl: 237 }, // round(8 * 29.5735) = round(236.588) = 237
        { displayValue: 16, amountMl: 473 }, // round(16 * 29.5735) = round(472.976) = 473
      ],
    });
  });
});
