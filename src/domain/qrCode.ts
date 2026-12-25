// A QR code (ISO/IEC 18004) as rows of dark and light squares: text in bytes,
// medium error correction, up to version 10 (213 bytes).
const EXTRA = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
const TOTAL = [0, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346];
const MEDIUM = 0;
const multiply = (a: number, b: number) => {
  let product = 0;
  for (let bit = 7; bit >= 0; bit--) {
    product = (product << 1) ^ ((product >> 7) * 0x11d);
    product ^= ((b >> bit) & 1) * a;
  }
  return product;
};
function correction(data: number[], length: number) {
  const divisor = Array<number>(length).fill(0);
  divisor[length - 1] = 1;
  let root = 1;
  for (let i = 0; i < length; i++) {
    for (let j = 0; j < length; j++)
      divisor[j] = multiply(divisor[j], root) ^ (divisor[j + 1] ?? 0);
    root = multiply(root, 2);
  }
  const rest = Array<number>(length).fill(0);
  for (const byte of data) {
    const factor = byte ^ rest.shift()!;
    rest.push(0);
    divisor.forEach((d, i) => (rest[i] ^= multiply(d, factor)));
  }
  return rest;
}
function codewords(text: string) {
  const bytes = [...new TextEncoder().encode(text)];
  const room = (v: number) => TOTAL[v] - EXTRA[v] * BLOCKS[v];
  const header = (v: number) => (v < 10 ? 12 : 20);
  const version = TOTAL.findIndex(
    (_, v) => v && bytes.length * 8 + header(v) <= room(v) * 8,
  );
  if (version < 0) throw new Error("Texto longo demais para o QR Code.");
  const bits: number[] = [];
  const push = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) bits.push((value >> i) & 1);
  };
  push(4, 4);
  push(bytes.length, header(version) - 4);
  for (const byte of bytes) push(byte, 8);
  const size = room(version) * 8;
  push(0, Math.min(4, size - bits.length));
  push(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < size; pad ^= 0xec ^ 0x11) push(pad, 8);
  const data = Array.from({ length: room(version) }, (_, i) =>
    bits.slice(i * 8, i * 8 + 8).reduce((n, bit) => n * 2 + bit, 0),
  );
  // Split in blocks, the longer ones last, and dealt out one byte at a time.
  const count = BLOCKS[version];
  const short = Math.floor(data.length / count);
  const longer = data.length % count;
  let at = 0;
  const blocks = Array.from({ length: count }, (_, i) =>
    data.slice(at, (at += short + (i >= count - longer ? 1 : 0))),
  );
  const extras = blocks.map((block) => correction(block, EXTRA[version]));
  const deal = (lists: number[][], length: number) =>
    Array.from({ length }, (_, i) => lists.flatMap((l) => l[i] ?? [])).flat();
  return {
    version,
    words: [...deal(blocks, short + 1), ...deal(extras, EXTRA[version])],
  };
}
const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];
// How hard it would be to read: long runs, big blots and false corners.
function penalty(grid: boolean[][]) {
  const size = grid.length;
  let points = 0;
  let dark = 0;
  for (const lines of [grid, grid[0].map((_, x) => grid.map((row) => row[x]))])
    for (const line of lines) {
      const text = line.map(Number).join("");
      for (const run of text.match(/0{5,}|1{5,}/g) ?? [])
        points += run.length - 2;
      for (let i = 0; i + 11 <= size; i++)
        if (/^(10111010000|00001011101)$/.test(text.slice(i, i + 11)))
          points += 40;
    }
  grid.forEach((row, y) =>
    row.forEach((on, x) => {
      dark += Number(on);
      if (
        on === row[x + 1] &&
        on === grid[y + 1]?.[x] &&
        on === grid[y + 1]?.[x + 1]
      )
        points += 3;
    }),
  );
  return points + Math.floor(Math.abs((dark / size ** 2) * 20 - 10)) * 10;
}
export function qrCode(text: string): boolean[][] {
  const { version, words } = codewords(text);
  const size = version * 4 + 17;
  const grid = Array.from({ length: size }, () =>
    Array<boolean | undefined>(size).fill(undefined),
  );
  const set = (x: number, y: number, dark: boolean) => {
    if (x >= 0 && y >= 0 && x < size && y < size) grid[y][x] = dark;
  };
  const square = (cx: number, cy: number, reach: number, light: number[]) => {
    for (let dy = -reach; dy <= reach; dy++)
      for (let dx = -reach; dx <= reach; dx++)
        set(
          cx + dx,
          cy + dy,
          !light.includes(Math.max(Math.abs(dx), Math.abs(dy))),
        );
  };
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  for (const [x, y] of [
    [3, 3],
    [size - 4, 3],
    [3, size - 4],
  ])
    square(x, y, 4, [2, 4]);
  if (version > 1) {
    const last = size - 7;
    const marks = version < 7 ? [6, last] : [6, (6 + last) / 2, last];
    for (const x of marks)
      for (const y of marks)
        if (
          !(x === 6 && y === 6) &&
          !(x === 6 && y === last) &&
          !(x === last && y === 6)
        )
          square(x, y, 2, [1]);
  }
  const format = (mask: number) => {
    const data = (MEDIUM << 3) | mask;
    let rest = data;
    for (let i = 0; i < 10; i++) rest = (rest << 1) ^ ((rest >> 9) * 0x537);
    const bits = ((data << 10) | rest) ^ 0x5412;
    const bit = (i: number) => ((bits >> i) & 1) === 1;
    for (let i = 0; i < 6; i++) set(8, i, bit(i));
    set(8, 7, bit(6));
    set(8, 8, bit(7));
    set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
    set(8, size - 8, true);
  };
  format(0);
  if (version >= 7) {
    let rest = version;
    for (let i = 0; i < 12; i++) rest = (rest << 1) ^ ((rest >> 11) * 0x1f25);
    const bits = (version << 12) | rest;
    for (let i = 0; i < 18; i++) {
      const dark = ((bits >> i) & 1) === 1;
      set(size - 11 + (i % 3), Math.floor(i / 3), dark);
      set(Math.floor(i / 3), size - 11 + (i % 3), dark);
    }
  }
  const free: [number, number][] = [];
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const up = ((right + 1) & 2) === 0;
    for (let i = 0; i < size; i++)
      for (const x of [right, right - 1]) {
        const y = up ? size - 1 - i : i;
        if (grid[y][x] === undefined) free.push([x, y]);
      }
  }
  free.forEach(([x, y], i) =>
    set(x, y, (((words[i >> 3] ?? 0) >> (7 - (i & 7))) & 1) === 1),
  );
  const flip = (mask: number) =>
    free.forEach(([x, y]) => {
      if (MASKS[mask](x, y)) grid[y][x] = !grid[y][x];
    });
  let best = { mask: 0, points: Infinity };
  MASKS.forEach((_, mask) => {
    flip(mask);
    format(mask);
    const points = penalty(grid as boolean[][]);
    if (points < best.points) best = { mask, points };
    flip(mask);
  });
  flip(best.mask);
  format(best.mask);
  return grid as boolean[][];
}
