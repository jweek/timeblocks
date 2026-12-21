import { TBError } from "./tberror";
/**
 * @class TBBits
 * @classdesc TBBits represents a collection of bits that can be used to store boolean values.
 * @example let bits = new TBBits(100);
 * @example bits.set(0, true);
 */
class TBBits {
  size: number;
  bits: Uint32Array;

  constructor(size: number, arrayBuffer?: ArrayBuffer) {
    this.size = size;
    if (arrayBuffer) {
      this.bits = new Uint32Array(arrayBuffer);
    } else {
      this.bits = new Uint32Array(Math.ceil(size / 32));
    }
  }

  /**
   * Sets or clears the bit at the given index.
   *
   * @param {number} bitIdx - The index of the bit to set or clear.
   * @param {boolean} value - The value to set the bit to. True sets the bit to 1, and false clears the bit to 0.
   *
   * @throws {Error} Throws an error if the index is out of range.
   */
  set(bitIdx: number, value: boolean | 0 | 1 = true): void {
    if (bitIdx >= this.size || bitIdx < 0) {
      throw new TBError("Bit index out of range");
    }
    const arrIdx = Math.floor(bitIdx / 32);
    const bitPosition = bitIdx % 32;

    if (value) {
      this.bits[arrIdx] |= 1 << bitPosition; // Set the bit
    } else {
      this.bits[arrIdx] &= ~(1 << bitPosition); // Clear the bit
    }
  }

  /**
   * Sets a range of bits to the given value.
   * @argument {number} bitIdx - The starting index of the range of bits to set.
   * @argument {number} count - The number of bits to set.
   * @argument {boolean} [value=true] - The value to set the bits to. True sets the bits to 1, and false clears the bits to 0.
   */
  setBits(bitIdx: number, count: number, value: boolean | 0 | 1 = true): void {
    for (let i = 0; i < count; i++) {
      const pos = (bitIdx + i) % this.size;
      this.set(pos, value);
    }
  }

  /**
   * Sets the bit at the given index to 0.
   *
   * @param {number} bitIdx - The index of the bit to clear.
   *
   * @throws {Error} Throws an error if the index is out of range.
   */
  clear(bitIdx: number): void {
    if (bitIdx >= this.size || bitIdx < 0) {
      throw new TBError("Bit index out of range");
    }
    const arrIdx = Math.floor(bitIdx / 32);
    const bitPosition = bitIdx % 32;
    this.bits[arrIdx] &= ~(1 << bitPosition);
  }

  /**
   * Gets the value of the bit at the given index.
   *
   * @param {number} bitIdx - The index of the bit to get.
   *
   * @throws {Error} Throws an error if the index is out of range.
   * @returns {boolean} Returns true if the bit is set to 1, and false if the bit is cleared to 0.
   */
  get(bitIdx: number) {
    if (bitIdx >= this.size || bitIdx < 0) {
      throw new TBError("Bit index out of range");
    }
    const arrIdx = Math.floor(bitIdx / 32);
    const bitPosition = bitIdx % 32;
    return (this.bits[arrIdx] & (1 << bitPosition)) !== 0;
  }

  /**
   * gets an estimate of the memory usage of the bit array
   * @returns {number} the estimated memory usage in bytes
   */
  getMemoryUsage(): number {
    const numberSizeInBytes = 8; // Memory used by a JavaScript number (in bytes)
    const uint32ElementSizeInBytes = 4; // Memory used by a single element in a Uint32Array (in bytes)

    const sizePropertyMemory = numberSizeInBytes; // Memory for the `size` property
    const bitsArrayMemory = uint32ElementSizeInBytes * this.bits.length; // Memory for the `bits` Uint32Array

    return sizePropertyMemory + bitsArrayMemory;
  }

  /**
   * @returns {string} A string representation of the bit array.
   * @example
   * 00111000 11100000 00111000 00000000
   * 00000000 00011100 11111000 11111000
   */
  toString(): string {
    let result = "";
    for (let i = 0; i < this.size; i++) {
      result = result + (this.get(i) ? "1" : "0");

      if (i % 32 === 31) {
        result = result + "\n"; // Add new line after every 32 bits
      } else if (i % 8 === 7) {
        result = result + " "; // Add space between bytes
      }
    }
    return result.trim();
  }

  /**
   * Performs a bitwise OR operation between the current bit array and another bit array.
   *
   * @param {TBBits} otherSet - The other bit array.
   */
  or(otherSet: TBBits): void {
    if (otherSet.size !== this.size) {
      throw new TBError("Size mismatch");
    }

    for (let i = 0; i < this.bits.length; i++) {
      this.bits[i] |= otherSet.bits[i];
    }
  }

  /**
   * Performs a bitwise AND operation between the current bit array and another bit array.
   *
   * @param {TBBits} otherBits - The other bit array.
   */
  and(otherBits: TBBits): void {
    if (otherBits.size !== this.size) {
      throw new TBError("Size mismatch");
    }

    for (let i = 0; i < this.bits.length; i++) {
      this.bits[i] &= otherBits.bits[i];
    }
  }

  /**
   * Clears every bit that is set in the other bit array (this AND NOT other).
   * The other bit array is not changed.
   *
   * @param {TBBits} otherSet - The bits to remove.
   */
  subtract(otherSet: TBBits): void {
    const invertedOtherSet = otherSet.clone();
    invertedOtherSet.invert();
    return this.and(invertedOtherSet);
  }

  /**
   * Performs a deep copy of the current bit array.
   * @returns {TBBits} A clone of the current bit array.
   */
  clone(): TBBits {
    const result = new TBBits(this.size);
    result.bits = this.bits.slice();
    return result;
  }

  getHtml(): string {
    let result = "<div style='background-color:#FFFFFF;font-family:monospace'>";
    const bitsPerByte = 8;
    const bytesPerRow = 4;

    for (
      let row = 0;
      row < Math.ceil(this.size / (bitsPerByte * bytesPerRow));
      row++
    ) {
      for (let byte = 0; byte < bytesPerRow; byte++) {
        for (let bit = 0; bit < bitsPerByte; bit++) {
          const idx =
            row * bitsPerByte * bytesPerRow + byte * bitsPerByte + bit;

          // Exit early if we've exceeded the size
          if (idx >= this.size) break;

          result += `<span class="bit-${this.get(idx) ? "1" : "0"}">${
            this.get(idx) ? "1" : "0"
          }</span>`;
        }
        if (byte !== bytesPerRow - 1) {
          result += " "; // Add space between bytes
        }
      }
      result += "<br>"; // Move to the next line after every row
    }
    result += "</div>";
    return result;
  }

  /**
   * Sets the bits in the current bit array to a predictable pattern of 1s and 0s.
   * (10110011 10001111 00001111 ...)
   */
  setTestPattern(): void {
    let value = true; // start with 1
    let count = 1; // count for repeating
    let pos = 0; // current position

    while (pos < this.size) {
      for (let i = 0; i < count; i++) {
        if (pos >= this.size) {
          break; // exit if we've reached the size
        }
        this.set(pos, value);
        pos++;
      }
      if (!value) count++; // increase count every other time
      value = !value; // toggle between 0 and 1
    }
  }

  /**
   * Sets the bits in the current bit array to a byte counting pattern.
   * (00000001 00000010 00000011 ...)
   */
  setByteCountingPattern(): void {
    let byteValue = 0x01; // starting byte value

    for (let i = 0; i < this.size; i += 8) {
      for (let j = 0; j < 8 && i + j < this.size; j++) {
        this.set(i + j, (byteValue & (1 << j)) !== 0);
      }
      byteValue++; // increment the byte value
    }
  }

  /**
   * Resize the bit array to the specified size.
   * If the new size is smaller than the current size, the array is truncated.
   * If the new size is larger than the current size, the array is padded with 0s.
   *
   * @param {number} newSize - The new size of the bit array.
   */
  resize(newSize: number): void {
    const newBits = new Uint32Array(Math.ceil(newSize / 32));
    const copyLength = Math.min(this.size, newSize);

    for (let i = 0; i < copyLength; i++) {
      newBits[i] = this.bits[i];
    }

    this.size = newSize;
    this.bits = newBits;
  }

  /**
   * Resizes the bit array to the specified size. Scales the contents of
   * the array to fit the new size.
   *
   * @param {number} newSize - The new size of the bit array.
   */
  scaleTo(newSize: number): void {
    if (newSize < 1) {
      throw new TBError("New size must be greater than 0");
    }

    const newBits = new Uint32Array(Math.ceil(newSize / 32));
    const scalingFactor = this.size / newSize;

    for (let i = 0; i < newSize; i++) {
      const oldBitIdx = Math.floor(i * scalingFactor);
      const oldArrIdx = Math.floor(oldBitIdx / 32);
      const oldBitPosition = oldBitIdx % 32;

      const bitValue = (this.bits[oldArrIdx] & (1 << oldBitPosition)) !== 0;

      const newArrIdx = Math.floor(i / 32);
      const newBitPosition = i % 32;

      if (bitValue) {
        newBits[newArrIdx] |= 1 << newBitPosition;
      } else {
        newBits[newArrIdx] &= ~(1 << newBitPosition);
      }
    }

    this.bits = newBits;
    this.size = newSize;
  }

  /**
   * Sets all bits in the current bit array to the given value.
   */
  setAll(value: boolean | 0 | 1): void {
    for (let i = 0; i < this.size; i++) {
      this.set(i, value);
    }
  }

  /**
   * Sets the bits in the current bit array to a segmented pattern.
   * (00001111 00001111 00001111 ...)
   */
  setSegmentedPattern(segmentSize: number = 4): void {
    if (segmentSize !== 4 && segmentSize !== 8) {
      throw new TBError("Segment size should be 4 or 8 bits");
    }

    let flag = true;

    for (let i = 0; i < this.size; i++) {
      if (i % segmentSize === 0) {
        flag = !flag; // toggle the flag every `segmentSize` bits
      }
      this.set(i, flag);
    }
  }

  getCompareHtml(compareBits: TBBits): string {
    let result = "<div style='background-color:#FFFFFF;font-family:monospace'>";
    const bitsPerByte = 8;
    const bytesPerRow = 4;
    const minSize = Math.min(this.size, compareBits.size);

    for (
      let row = 0;
      row < Math.ceil(minSize / (bitsPerByte * bytesPerRow));
      row++
    ) {
      for (let byte = 0; byte < bytesPerRow; byte++) {
        for (let bit = 0; bit < bitsPerByte; bit++) {
          const idx =
            row * bitsPerByte * bytesPerRow + byte * bitsPerByte + bit;

          // Exit early if we've exceeded the minSize
          if (idx >= minSize) break;

          const currentBit = this.get(idx);
          const compareBit = compareBits.get(idx);

          const underline =
            currentBit !== compareBit
              ? ' style="background-color:#000000;color:#FFFFFF;"'
              : "";
          result += `<span ${underline}>${currentBit ? "1" : "0"}</span>`;
        }
        if (byte !== bytesPerRow - 1) {
          result += " "; // Add space between bytes
        }
      }
      result += "<br>"; // Move to the next line after every row
    }
    result += `</div>`;
    return result;
  }

  /**
   * Performs a specified bitwise operation on a bit at the given index.
   *
   * @param {number} bitIdx - The index of the bit to be operated on.
   * @param {boolean} otherBitValue - The value of the other bit (true for 1, false for 0).
   * @param {string} operation - The operation to perform. Can be one of the following:
   *                             "overwrite" - Overwrite the bit at bitIdx with otherBitValue.
   *                             "OR" - Set the resultant bit if either current bit or source bit is 1.
   *                             "XOR" - Set the resultant bit if current bit is different from source bit.
   *                             "NOT" - Set the resultant bit to the inverse of otherBitValue.
   *                             "AND" - Set the resultant bit to the logical AND of current bit and otherBitValue.
   *                             "NAND" - Set the resultant bit to the logical NAND of current bit and otherBitValue.
   *                             "NOR" - Set the resultant bit to the logical NOR of current bit and otherBitValue.
   *
   * @throws {Error} Throws an error if an unsupported operation is provided.
   * @returns {void}
   */
  operateOnBit(
    bitIdx: number,
    otherBitValue: 0 | 1 | boolean,
    operation: string
  ): void {
    const currentBitValue = this.get(bitIdx);
    operation = operation.toUpperCase();

    switch (operation) {
      case "OVERWRITE":
        this.set(bitIdx, otherBitValue);
        break;
      case "OR":
        this.set(bitIdx, currentBitValue || otherBitValue);
        break;
      case "XOR":
        this.set(bitIdx, currentBitValue !== otherBitValue);
        break;
      case "NOT":
        this.set(bitIdx, !otherBitValue);
        break;
      case "AND":
        this.set(bitIdx, currentBitValue && otherBitValue);
        break;
      case "NAND":
        this.set(bitIdx, !(currentBitValue && otherBitValue));
        break;
      case "NOR":
        this.set(bitIdx, !(currentBitValue || otherBitValue));
        break;
      default:
        throw new TBError(`Unsupported operation: ${operation}`);
    }
  }

  /**
   * Inverts all bits in the current bit array.
   */
  invert(): void {
    for (let i = 0; i < this.bits.length; i++) {
      this.bits[i] = ~this.bits[i];
    }
  }

  /**
   * @returns {number} The number of bits that are set to 1.
   */
  getOnCount(): number {
    let count = 0;
    for (let i = 0; i < this.size; i++) {
      if (this.get(i)) {
        count++;
      }
    }
    return count;
  }

  /**
   * @returns {number} The number of bits that are set to 0.
   */
  getOffCount(): number {
    return this.size - this.getOnCount();
  }
}

export { TBBits };
