/** The signs that old Western Windows programs have at 0x80 to 0x9F. All other bytes are the same in Unicode. */
const SIGNS = "€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ";

export const windowsSign = (byte: number) => (byte >= 0x80 && byte <= 0x9f ? SIGNS[byte - 0x80] : String.fromCharCode(byte));
