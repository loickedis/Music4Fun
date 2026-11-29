export function inflateZlib(data: Uint8Array): Uint8Array {
  if (data.length < 6) throw new Error("zlib: too short");
  if ((data[0] & 0x0f) !== 8) throw new Error("zlib: unsupported method");
  if (((data[0] << 8) | data[1]) % 31 !== 0) throw new Error("zlib: bad header");
  return inflateRaw(data.subarray(2));
}

class BitReader {
  private data: Uint8Array;
  private pos = 0;
  private bitBuffer = 0;
  private bitCount = 0;

  constructor(data: Uint8Array) {
    this.data = data;
  }

  readBit(): number {
    if (this.bitCount === 0) {
      if (this.pos >= this.data.length) throw new Error("inflate: out of input");
      this.bitBuffer = this.data[this.pos++];
      this.bitCount = 8;
    }
    const bit = this.bitBuffer & 1;
    this.bitBuffer >>= 1;
    this.bitCount--;
    return bit;
  }

  readBits(count: number): number {
    let value = 0;
    for (let i = 0; i < count; i++) {
      value |= this.readBit() << i;
    }
    return value;
  }

  alignToByte(): void {
    this.bitCount = 0;
  }

  skipBytes(count: number): void {
    this.pos += count;
    this.bitBuffer = 0;
    this.bitCount = 0;
  }

  get bytePosition(): number {
    return this.pos - (this.bitCount > 0 ? 1 : 0);
  }
}

type HuffmanTable = Map<number, number>;

function buildTable(lengths: Int32Array): HuffmanTable {
  const table: HuffmanTable = new Map();
  let code = 0;
  for (let len = 1; len <= 15; len++) {
    for (let symbol = 0; symbol < lengths.length; symbol++) {
      if (lengths[symbol] === len) {
        table.set((len << 16) | code, symbol);
        code++;
      }
    }
    code <<= 1;
  }
  return table;
}

function decodeSymbol(reader: BitReader, table: HuffmanTable): number {
  let code = 0;
  for (let len = 1; len <= 15; len++) {
    code = (code << 1) | reader.readBit();
    const symbol = table.get((len << 16) | code);
    if (symbol !== undefined) return symbol;
  }
  throw new Error("inflate: invalid code");
}

const LENGTH_BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LENGTH_EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DIST_BASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const DIST_EXTRA = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const CODE_LENGTH_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

export function inflateRaw(data: Uint8Array): Uint8Array {
  const reader = new BitReader(data);
  const out: number[] = [];

  const fixedLiteralLengths = new Int32Array(288);
  for (let i = 0; i < 144; i++) fixedLiteralLengths[i] = 8;
  for (let i = 144; i < 256; i++) fixedLiteralLengths[i] = 9;
  for (let i = 256; i < 280; i++) fixedLiteralLengths[i] = 7;
  for (let i = 280; i < 288; i++) fixedLiteralLengths[i] = 8;
  const fixedDistanceLengths = new Int32Array(30).fill(5);

  const readBlock = (literalTable: HuffmanTable, distanceTable: HuffmanTable) => {
    for (;;) {
      const symbol = decodeSymbol(reader, literalTable);
      if (symbol === 256) return;
      if (symbol < 256) {
        out.push(symbol);
        continue;
      }
      const lengthIndex = symbol - 257;
      if (lengthIndex >= LENGTH_BASE.length) throw new Error("inflate: bad length symbol");
      const length = LENGTH_BASE[lengthIndex] + reader.readBits(LENGTH_EXTRA[lengthIndex]);
      const distSymbol = decodeSymbol(reader, distanceTable);
      if (distSymbol >= DIST_BASE.length) throw new Error("inflate: bad distance symbol");
      const distance = DIST_BASE[distSymbol] + reader.readBits(DIST_EXTRA[distSymbol]);
      if (distance > out.length) throw new Error("inflate: distance too far");
      for (let i = 0; i < length; i++) {
        out.push(out[out.length - distance]);
      }
    }
  };

  for (;;) {
    const bfinal = reader.readBit();
    const btype = reader.readBits(2);
    if (btype === 0) {
      reader.alignToByte();
      const pos = reader.bytePosition;
      const len = data[pos] | (data[pos + 1] << 8);
      const nlen = data[pos + 2] | (data[pos + 3] << 8);
      if ((len ^ 0xffff) !== nlen) throw new Error("inflate: stored block length mismatch");
      for (let i = 0; i < len; i++) {
        out.push(data[pos + 4 + i]);
      }
      reader.skipBytes(4 + len);
    } else if (btype === 1) {
      readBlock(buildTable(fixedLiteralLengths), buildTable(fixedDistanceLengths));
    } else if (btype === 2) {
      const hlit = reader.readBits(5) + 257;
      const hdist = reader.readBits(5) + 1;
      const hclen = reader.readBits(4) + 4;
      const codeLengths = new Int32Array(19);
      for (let i = 0; i < hclen; i++) {
        codeLengths[CODE_LENGTH_ORDER[i]] = reader.readBits(3);
      }
      const codeLengthTable = buildTable(codeLengths);
      const allLengths = new Int32Array(hlit + hdist);
      let index = 0;
      while (index < allLengths.length) {
        const symbol = decodeSymbol(reader, codeLengthTable);
        if (symbol < 16) {
          allLengths[index++] = symbol;
        } else if (symbol === 16) {
          if (index === 0) throw new Error("inflate: repeat with no previous");
          const repeat = 3 + reader.readBits(2);
          const prev = allLengths[index - 1];
          for (let i = 0; i < repeat; i++) allLengths[index++] = prev;
        } else if (symbol === 17) {
          const repeat = 3 + reader.readBits(3);
          index += repeat;
        } else {
          const repeat = 11 + reader.readBits(7);
          index += repeat;
        }
        if (index > allLengths.length) throw new Error("inflate: too many code lengths");
      }
      const literalLengths = allLengths.subarray(0, hlit);
      const distanceLengths = allLengths.subarray(hlit);
      readBlock(buildTable(literalLengths), buildTable(distanceLengths));
    } else {
      throw new Error("inflate: bad block type");
    }
    if (bfinal) break;
  }

  return Uint8Array.from(out);
}
