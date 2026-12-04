/**
 * Saskatchewan correction table (tools/build_data.py): per-township offsets in metres that
 * move the theoretical DLS grid onto the real one, measured from public well locations
 * (Government of Saskatchewan, Ministry of Energy and Resources).
 * q: 0 = measured in this township, 1 = interpolated from townships nearby, 2 = far from any data.
 */
export interface SkCalibrationData {
  version: number;
  meridians: Record<string, { rgeMin: number; rgeMax: number; twpMax: number; dx: number[]; dy: number[]; q: number[] }>;
}

export interface Offset { dx: number; dy: number; quality: 0 | 1 | 2 }

export class SkCalibration {
  constructor(private data: SkCalibrationData) {}

  offset(mer: number, twp: number, rge: number): Offset | null {
    const t = this.data.meridians[String(mer)];
    if (!t || rge < t.rgeMin || rge > t.rgeMax || twp < 1 || twp > t.twpMax) return null;
    const i = (twp - 1) * (t.rgeMax - t.rgeMin + 1) + (rge - t.rgeMin);
    return { dx: t.dx[i], dy: t.dy[i], quality: t.q[i] as 0 | 1 | 2 };
  }
}
