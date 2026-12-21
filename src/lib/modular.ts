/** Whole-number arithmetic on moments, in seconds. */
export class Modular {
  /** the largest number that is still worked out exactly */
  static readonly SAFE = 2 ** 50;

  static mod(x: number, m: number): number {
    return ((x % m) + m) % m;
  }

  /** a * b mod m without losing digits */
  static mulMod(a: number, b: number, m: number): number {
    let result = 0;
    a = Modular.mod(a, m);
    while (b > 0) {
      if (b % 2 === 1) result = (result + a) % m;
      a = (a * 2) % m;
      b = Math.floor(b / 2);
    }
    return result;
  }

  /** x such that a * x = 1 mod m. m = 1 gives 0 */
  static inverse(a: number, m: number): number {
    let [r0, r1, t0, t1] = [m, Modular.mod(a, m), 0, 1];
    while (r1 !== 0) {
      const q = Math.floor(r0 / r1);
      [r0, r1] = [r1, r0 - q * r1];
      [t0, t1] = [t1, t0 - q * t1];
    }
    return Modular.mod(t0, m);
  }

  static gcd(a: number, b: number): number {
    return b ? Modular.gcd(b, a % b) : a;
  }
}
