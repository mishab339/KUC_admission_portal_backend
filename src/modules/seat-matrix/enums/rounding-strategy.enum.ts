export enum RoundingStrategy {
  /**
   * All quota seats are floored. Open quota absorbs any residual seats
   * so that sanctioned total is always maintained exactly.
   * This is the prospectus-mandated strategy (no rounding to nearest whole number).
   */
  FLOOR_OPEN_ABSORBS = 'floor_open_absorbs',
}
