// Types 5–9 are casino halls, 10–13 are shops and 14 is the publicity station.
export const SECURITIES_CENTER = 15;
export const MANAGEMENT_FEE = 100;
export const ORIGINAL_FACILITIES = [0, 1, 2, 3, 4] as const;
export const STANDARD_FACILITIES = [...ORIGINAL_FACILITIES, SECURITIES_CENTER];
export const FACILITY_MAX_LEVEL = [1, 5, 5, 1, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 1];
