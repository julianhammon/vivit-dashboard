// Units for weights lifted. Stored in kilograms, shown in the student's unit
// (pounds by default, set in Settings).

export type WeightUnit = "lb" | "kg";

export const KG_PER_LB = 0.45359237;

export const DEFAULT_WEIGHT_UNIT: WeightUnit = "lb";
