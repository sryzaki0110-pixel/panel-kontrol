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

export interface ParseVoiceOptions {
  allowGenericLamp?: boolean;
}

const ON_KEYWORDS = [
  'nyala',
  'nyalakan',
  'nyalain',
  'hidup',
  'hidupkan',
  'hidupin',
  'buka',
  'aktifkan',
  'aktifin',
  'terang',
  'terangkan',
  'terangin',
  'on',
  'turn on',
  'switch on',
];

const OFF_KEYWORDS = [
  'mati',
  'matikan',
  'matiin',
  'padam',
  'padamkan',
  'tutup',
  'nonaktifkan',
  'matikanlah',
  'gelap',
  'gelapkan',
  'gelapin',
  'off',
  'turn off',
  'switch off',
];

function normalizeTranscript(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^\w\s°,]/g, ' ')
    .replace(/\b(lampunya)\b/g, 'lampu')
    .replace(/\b(komputernya|nugie)\b/g, 'komputer')
    .replace(/\b(acnya|ace|ase|a c)\b/g, 'ac')
    .replace(/\blampu satu\b/g, 'lampu 1')
    .replace(/\blampu dua\b/g, 'lampu 2')
    .replace(/\s+/g, ' ')
    .trim();
}

function detectPowerIntent(text: string): LampPower | null {
  const padded = ` ${text} `;
  const hasOff = OFF_KEYWORDS.some((kw) => padded.includes(` ${kw} `));
  const hasOn = ON_KEYWORDS.some((kw) => padded.includes(` ${kw} `));

  if (hasOff && !hasOn) return 'OFF';
  if (hasOn && !hasOff) return 'ON';

  if (/\b(off|mati|matikan|matiin|padam|gelap|gelapin)\b/.test(text)) {
    return 'OFF';
  }
  if (/\b(on|nyala|nyalakan|nyalain|hidup|hidupkan|hidupin|terang)\b/.test(text)) {
    return 'ON';
  }
  return null;
}

function parseSingleClause(
  normalized: string,
  inheritedPower: LampPower | null,
  allowGenericLamp: boolean
): VoiceCommandAction | null {
  if (!normalized) return null;

  const detectedPower = detectPowerIntent(normalized);
  const power = detectedPower ?? inheritedPower;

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
    if (
      /\b(meja|belajar|desk|laptop|komputer|pc|monitor)\b/.test(normalized) &&
      detectedPower === null
    ) {
      return {
        type: 'camera',
        preset: 'desk',
        feedback: 'Kamera diarahkan ke Meja Belajar',
      };
    }
    if (/\b(ac|pendingin)\b/.test(normalized) && detectedPower === null) {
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

    if (/\b(dinginkan|dinginin|turunkan|turunin|lebih dingin|kecilkan)\b/.test(normalized)) {
      return {
        type: 'ac_temp_delta',
        delta: -2,
        feedback: 'Suhu AC diturunkan 2°C',
      };
    }

    if (/\b(naikkan|naikin|hangatkan|lebih hangat|besarkan)\b/.test(normalized)) {
      return {
        type: 'ac_temp_delta',
        delta: 2,
        feedback: 'Suhu AC dinaikkan 2°C',
      };
    }
  }

  // 3. All lamps / whole room darkness shortcuts
  if (
    /\b(semua lampu|seluruh lampu|semua|gelapkan ruangan|gelapin ruangan|mode gelap|terangkan ruangan|terangin ruangan)\b/.test(
      normalized
    )
  ) {
    const targetPower =
      power ?? (/\bgelap/.test(normalized) ? 'OFF' : 'ON');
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
  if (
    /\b(lampu belajar|belajar|lampu meja|meja|lampu 2|study lamp|desk lamp)\b/.test(
      normalized
    )
  ) {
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
  if (
    /\b(lampu ruangan|ruangan|lampu utama|lampu gantung|lampu 1|room light|ceiling)\b/.test(
      normalized
    )
  ) {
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
  if (
    /\b(komputer|computer|pc|cpu|monitor|layar|desktop|nugi)\b/.test(normalized)
  ) {
    if (power) {
      return {
        type: 'komputer',
        power,
        feedback:
          power === 'ON'
            ? 'Komputer dinyalakan (NUGI)'
            : 'Komputer dimatikan',
      };
    }
  }

  // 8. Generic "nyalakan lampu" / "matikan lampu" -> only when finalized
  if (allowGenericLamp && /\blampu\b/.test(normalized) && power) {
    return {
      type: 'all_lamps',
      power,
      feedback:
        power === 'ON' ? 'Semua lampu dinyalakan' : 'Semua lampu dimatikan',
    };
  }

  return null;
}

export function getVoiceActionSignature(action: VoiceCommandAction): string {
  switch (action.type) {
    case 'lampu1':
    case 'lampu2':
    case 'all_lamps':
    case 'ac':
    case 'komputer':
      return `${action.type}:${action.power}`;
    case 'ac_temp':
      return `ac_temp:${action.temp}`;
    case 'ac_temp_delta':
      return `ac_temp_delta:${action.delta}`;
    case 'camera':
      return `camera:${action.preset}`;
  }
}

export function parseVoiceCommands(
  rawTranscript: string,
  options: ParseVoiceOptions = {}
): VoiceCommandAction[] {
  const allowGenericLamp = options.allowGenericLamp ?? true;
  const normalized = normalizeTranscript(rawTranscript);
  if (!normalized) return [];

  const clauses = normalized
    .split(/\s*(?:,|\b(?:dan|lalu|kemudian|serta)\b)\s*/)
    .map((c) => c.trim())
    .filter(Boolean);

  const actions: VoiceCommandAction[] = [];
  const seen = new Set<string>();
  let inheritedPower: LampPower | null = null;

  for (const clause of clauses) {
    const clausePower = detectPowerIntent(clause);
    if (clausePower) {
      inheritedPower = clausePower;
    }

    const action = parseSingleClause(clause, inheritedPower, allowGenericLamp);
    if (action) {
      const sig = getVoiceActionSignature(action);
      if (!seen.has(sig)) {
        seen.add(sig);
        actions.push(action);
      }
    }
  }

  return actions;
}

export function parseVoiceCommand(
  rawTranscript: string,
  options: ParseVoiceOptions = {}
): VoiceCommandAction | null {
  const actions = parseVoiceCommands(rawTranscript, options);
  return actions[0] ?? null;
}
