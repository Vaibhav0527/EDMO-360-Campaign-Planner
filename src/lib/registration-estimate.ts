export const CPR_DISCLAIMER =
  "Cost per registration (CPR) values are fictional planning assumptions for Connected University, not real performance predictions.";

/**
 * Calculates estimated registrations as floor(budget / CPR).
 * Zero-budget or zero-CPR channels (e.g., Organic, Email) always return 0
 * without inventing paid registrations.
 */
export function computeEstimatedRegistrations(
  budget: number,
  costPerRegistration: number,
): number {
  if (
    !Number.isFinite(budget) ||
    !Number.isFinite(costPerRegistration) ||
    budget <= 0 ||
    costPerRegistration <= 0
  ) {
    return 0;
  }
  return Math.floor(budget / costPerRegistration);
}
