/** @deprecated Import from arrayUtils instead. */
export { shuffled } from "./arrayUtils.ts";

// Capitalizes the first character, optionally lowercases the rest
export function capitalizeFirst(str: string, lowercaseRest: boolean = true): string {
  const remainingChars = !lowercaseRest ? str.slice(1) : str.slice(1).toLowerCase();
  return str.charAt(0).toUpperCase() + remainingChars;
}

// Converts a string to snake_case
export function toSnakeCase(input: string): string {
  return input.toLowerCase().replace(/\s+/g, "_");
}

// Converts a binary string to decimal number
export function binaryToDecimal(binaryStr: string): number {
  return parseInt(binaryStr, 2);
}

// Converts a decimal number to a binary string, padded to 'pad' length
export function decimalToBinary(decimal: number, pad: number = 4): string {
  return decimal.toString(2).padStart(pad, "0");
}

// Generates a random binary string of given length
export function randomBinaryString(length: number): string {
  const randomInt = Math.floor(Math.random() * Math.pow(2, length));
  const binaryString = randomInt.toString(2);
  return binaryString.padStart(length, "0");
}

// Gets the namespace (before colon) from a string like 'namespace:value'
export function getNamespace(str: string): string | null {
  const colonIndex = str.indexOf(":");
  return colonIndex !== -1 ? str.substring(0, colonIndex) : null;
}

// Removes the namespace (everything before and including colon)
export function stripNamespace(str: string): string {
  return str.replace(/^.*?:/, "");
}

// Wraps a string into chunks of maxCharLength
export function wrapText(str: string, maxCharLength: number): string[] {
  const words = str.split(" ");
  const chunks: string[] = [];
  let currentChunk = "";
  let currentLength = 0;
  for (const word of words) {
    const wordLength = word.length;
    if (currentLength + wordLength > maxCharLength) {
      chunks.push(currentChunk);
      currentChunk = "";
      currentLength = 0;
    }
    currentChunk += (currentChunk ? " " : "") + word;
    currentLength += wordLength + 1;
  }
  if (currentChunk) {
    chunks.push(currentChunk);
  }
  return chunks;
}

// Returns a hash code for a string
export function stringHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const charCode = str.charCodeAt(i);
    hash = (hash << 5) - hash + charCode;
    hash = hash & hash;
  }
  return Math.abs(hash);
}
