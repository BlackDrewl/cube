/** Starts fast and settles gently. t runs from 0 to 1. */
export const easeOut = (t: number) => 1 - (1 - t) ** 3;
