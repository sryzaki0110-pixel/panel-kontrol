import type { LampPower } from '../types/smartHome';

export type CameraPresetTarget = 'isometric' | 'desk' | 'ac';

export type VoiceCommandAction =
  | { type: 'lampu1'; power: LampPower; feedback: string }
  | { type: 'lampu2'; power: LampPower; feedback: string }
  | { type: 'all_lamps'; power: LampPower; feedback: string }
  | { type: 'ac'; power: LampPower; feedback: string }
  | { type: 'ac_temp'; temp: number; feedback: string }
  | { type: 'ac_temp_delta'; delta: number; feedback: string }
  | { type: 'komputer'; power: LampPower; feedback: string }
  | { type: 'camera'; preset: CameraPresetTarget; feedback: string };

const ON_KEYWORDS = [
  'nyala',
  'nyalakan',
  'hidup',
  'hidupkan',
  'buka',
  'aktifkan',
  'terang',
  'terangkan',
  'on',
  'turn on',
  'switch on',
];

const OFF_KEYWORDS = [
  'mati',
  'matikan',
  'padam',
  'padamkan',
  'tutup',
  'nonaktifkan',
  'gelap',
  'gelapkan',
  'off',
  'turn off',
  'switch off',
];

function detectPowerIntent(text: string): LampPower | null {
  const padded = ` ${text} `;
  const hasOff = OFF_KEYWORDS.some((kw) => padded.includes(` ${kw} `) || text.includes(kw));
  const hasOn = ON_KEYWORDS.some((kw) => padded.includes(` ${kw} `) || text.includes(kw));

  if (hasOff && !hasOn) return 'OFF';
  if (hasOn && !hasOff) return 'ON';

  // Tie-break for exact trailing word
  if (/\b(off|mati|matikan|padam|gelap)\b/.test(text)) return 'OFF';
  if (/\b(on|nyala|nyalakan|hidup|hidupkan|terang)\b/.test(text)) return 'ON';
  return null;
}

export function parseVoiceCommand(rawTranscript: string): VoiceCommandAction | null {
  const normalized = rawTranscript
    .toLowerCase()
    .replace(/[^\w\s°]/g, ' ')
    .replace(/\blampu satu\b/g, 'lampu 1')
    .replace(/\blampu dua\b/g, 'lampu 2')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) return null;

  // 1. Camera view commands
  const mentionsCamera =
    /\b(kamera|camera|lihat|tampilan|tampilkan|fokus|zoom|sudut|mode)\b/.test(
      normalized
    );
  if (mentionsCamera) {
    if (/\b(isometrik|isometric|awal|semua|utama|reset)\b/.test(normalized)) {
      return {
        type: 'camera',
        preset: 'isometric',
        feedback: 'Kamera dialihkan ke sudut Isometrik',
      };
    }
    if (/\b(meja|belajar|desk|laptop|komputer|pc|monitor)\b/.test(normalized) && detectPowerIntent(normalized) === null) {
      return {
        type: 'camera',
        preset: 'desk',
        feedback: 'Kamera diarahkan ke Meja Belajar',
      };
    }
    if (/\b(ac|pendingin)\b/.test(normalized) && detectPowerIntent(normalized) === null) {
      return {
        type: 'camera',
        preset: 'ac',
        feedback: 'Kamera diarahkan ke Unit AC',
      };
    }
  }

  // 2. AC temperature numeric command (e.g. "atur ac 20 derajat", "suhu ac 18")
  if (/\b(ac|suhu|pendingin)\b/.test(normalized)) {
    const tempMatch = normalized.match(/\b(1[6-9]|2[0-9]|30)\b/);
    if (tempMatch) {
      const targetTemp = Number.parseInt(tempMatch[1], 10);
      return {
        type: 'ac_temp',
        temp: targetTemp,
        feedback: `Suhu AC diatur ke ${targetTemp}°C`,
      };
    }

    if (/\b(dinginkan|turunkan|lebih dingin|kecilkan)\b/.test(normalized)) {
      return {
        type: 'ac_temp_delta',
        delta: -2,
        feedback: 'Suhu AC diturunkan 2°C',
      };
    }

    if (/\b(naikkan|hangatkan|lebih hangat|besarkan)\b/.test(normalized)) {
      return {
        type: 'ac_temp_delta',
        delta: 2,
        feedback: 'Suhu AC dinaikkan 2°C',
      };
    }
  }

  const power = detectPowerIntent(normalized);

  // 3. All lamps / whole room darkness shortcuts
  if (
    /\b(semua lampu|seluruh lampu|semua|gelapkan ruangan|mode gelap|terangkan ruangan)\b/.test(
      normalized
    )
  ) {
    const targetPower =
      power ?? (/\bgelap\b/.test(normalized) ? 'OFF' : 'ON');
    return {
      type: 'all_lamps',
      power: targetPower,
      feedback:
        targetPower === 'ON'
          ? 'Semua lampu dinyalakan'
          : 'Semua lampu dimatikan',
    };
  }

  // 4. Lampu Belajar (Lampu 2)
  if (/\b(lampu belajar|belajar|lampu meja|meja|lampu 2|study lamp|desk lamp)\b/.test(normalized)) {
    if (power) {
      return {
        type: 'lampu2',
        power,
        feedback:
          power === 'ON'
            ? 'Lampu Belajar dinyalakan'
            : 'Lampu Belajar dimatikan',
      };
    }
  }

  // 5. Lampu Ruangan (Lampu 1)
  if (/\b(lampu ruangan|ruangan|lampu utama|lampu gantung|lampu 1|room light|ceiling)\b/.test(normalized)) {
    if (power) {
      return {
        type: 'lampu1',
        power,
        feedback:
          power === 'ON'
            ? 'Lampu Ruangan dinyalakan'
            : 'Lampu Ruangan dimatikan',
      };
    }
  }

  // 6. AC Power ON/OFF
  if (/\b(ac|pendingin|air conditioner)\b/.test(normalized)) {
    if (power) {
      return {
        type: 'ac',
        power,
        feedback:
          power === 'ON' ? 'AC Ruangan dinyalakan' : 'AC Ruangan dimatikan',
      };
    }
  }

  // 7. Komputer Meja Power ON/OFF
  if (/\b(komputer|computer|pc|monitor|layar|desktop|nugi)\b/.test(normalized)) {
    if (power) {
      return {
        type: 'komputer',
        power,
        feedback:
          power === 'ON'
            ? 'Komputer dinyalakan, menampilkan layar NUGI'
            : 'Komputer dimatikan',
      };
    }
  }

  // 8. Generic "nyalakan lampu" / "matikan lampu" without specifying which -> controls all lamps
  if (/\blampu\b/.test(normalized) && power) {
    return {
      type: 'all_lamps',
      power,
      feedback:
        power === 'ON' ? 'Semua lampu dinyalakan' : 'Semua lampu dimatikan',
    };
  }

  return null;
}
