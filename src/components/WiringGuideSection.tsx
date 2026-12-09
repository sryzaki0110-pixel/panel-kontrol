import { useState } from 'react';
import {
  AlertTriangle,
  Cable,
  Cpu,
  Download,
  Image as ImageIcon,
} from 'lucide-react';
import type { CodeGeneratorConfig } from '../utils/arduinoCodeGenerator';

interface WiringGuideSectionProps {
  config: CodeGeneratorConfig;
}

const REFERENCE_IMAGE_URL =
  '/src/assets/images/esp32_smart_home_wiring_reference_1796798743722.jpg';

export function WiringGuideSection({ config }: WiringGuideSectionProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const [viewTab, setViewTab] = useState<'both' | 'schematic' | 'photo'>('both');

  const boardLabel = config.board.toUpperCase();
  const isEsp32 = config.board === 'esp32';
  const power5VPin = isEsp32 ? 'VIN (5V)' : 'VU / VIN (5V)';
  const power3VPin = '3V3 (3.3V)';
  const hasDhtSensor = config.sensorSource !== 'simulation';
  const sensorLabel =
    config.sensorSource === 'dht22' ? 'DHT22' : 'DHT11';

  const pinRows = [
    {
      component: 'Modul Relay 2 Channel',
      modulePin: 'VCC',
      boardPin: power5VPin,
      wireColor: 'Merah',
      dotColor: '#DC2626',
      note: 'Suplai daya 5V untuk koil relay',
    },
    {
      component: 'Modul Relay 2 Channel',
      modulePin: 'GND',
      boardPin: 'GND',
      wireColor: 'Hitam',
      dotColor: '#2B1B14',
      note: 'Ground bersama rangkaian',
    },
    {
      component: 'Relay Channel 1 (Lampu 1)',
      modulePin: 'IN1',
      boardPin: `GPIO ${config.pinLampu1}`,
      wireColor: 'Kuning',
      dotColor: '#CA8A04',
      note: 'Sinyal kontrol topik lampu1',
    },
    {
      component: 'Relay Channel 2 (Lampu 2)',
      modulePin: 'IN2',
      boardPin: `GPIO ${config.pinLampu2}`,
      wireColor: 'Biru',
      dotColor: '#0284C7',
      note: 'Sinyal kontrol topik lampu2',
    },
    ...(hasDhtSensor
      ? [
          {
            component: `Sensor Suhu ${sensorLabel}`,
            modulePin: 'VCC (+)',
            boardPin: power3VPin,
            wireColor: 'Merah',
            dotColor: '#DC2626',
            note: 'Daya sensor 3.3V stabil',
          },
          {
            component: `Sensor Suhu ${sensorLabel}`,
            modulePin: 'DATA (OUT)',
            boardPin: `GPIO ${config.pinSensor}`,
            wireColor: 'Hijau',
            dotColor: '#15803D',
            note: 'Pembacaan data suhu topik suhu',
          },
          {
            component: `Sensor Suhu ${sensorLabel}`,
            modulePin: 'GND (-)',
            boardPin: 'GND',
            wireColor: 'Hitam',
            dotColor: '#2B1B14',
            note: 'Ground sensor',
          },
        ]
      : []),
  ];

  return (
    <section
      aria-label="Panduan Wiring dan Gambar Referensi Perakitan"
      className="rounded-2xl border border-[#C8AD90] bg-[#F7EFE4] p-6 sm:p-8"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold tracking-tight text-[#3E2723]">
            Panduan Wiring &amp; Referensi Perakitan
          </h2>
          <p className="mt-1 text-xs text-[#6D4C3D]">
            Pin otomatis mengikuti pengaturan Code Generator ({boardLabel} · Lampu 1 GPIO {config.pinLampu1} · Lampu 2 GPIO {config.pinLampu2}).
          </p>
        </div>

        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#C8AD90] bg-[#EAD7C0] text-[#8C4A27]"
          aria-hidden="true"
        >
          <Cable className="h-5 w-5" />
        </div>
      </div>

      {/* Filter Tampilan Visual */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#DFCBB5] pt-5">
        <div className="inline-flex items-center gap-1 rounded-xl border border-[#C8AD90] bg-[#EFE2D1] p-1">
          {(
            [
              { id: 'both', label: 'Semua Visual' },
              { id: 'photo', label: 'Foto Referensi' },
              { id: 'schematic', label: 'Skema Pin' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewTab(tab.id)}
              className={`min-h-[34px] whitespace-nowrap rounded-lg px-3 py-1 text-xs font-medium transition-colors duration-150 ${
                viewTab === tab.id
                  ? 'bg-[#FBF6EE] text-[#4A2C1D] shadow-xs'
                  : 'text-[#6D4C3D] hover:text-[#3E2723]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <a
          href={REFERENCE_IMAGE_URL}
          download="referensi_wiring_smart_home_esp32.jpg"
          className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#C8AD90] bg-[#EFE2D1] px-3 py-1.5 text-xs font-semibold text-[#4A2C1D] transition-colors duration-150 hover:bg-[#E5D1B8]"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Unduh Gambar Referensi
        </a>
      </div>

      {/* Gambar Referensi Perakitan */}
      {(viewTab === 'both' || viewTab === 'photo') && (
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#3E2723]">
              Gambar Referensi Perakitan Fisik
            </span>
            <span className="text-[11px] text-[#6D4C3D]">
              ESP32 · Relay 2 Channel · 2 Lampu · DHT11
            </span>
          </div>

          {imageFailed ? (
            <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-xl border border-[#C8AD90] bg-[#EFE2D1] p-6 text-center">
              <ImageIcon className="h-8 w-8 text-[#8C4A27]" aria-hidden="true" />
              <p className="text-xs font-medium text-[#3E2723]">
                Referensi Visual Perakitan {boardLabel}
              </p>
              <p className="max-w-sm text-[11px] text-[#6D4C3D]">
                Gunakan skema pin interaktif dan tabel koneksi di bawah untuk merakit modul relay 2 channel dan sensor suhu.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-[#C8AD90] bg-[#EFE2D1]">
              <img
                src={REFERENCE_IMAGE_URL}
                alt="Gambar referensi perakitan ESP32 dengan modul relay 2 channel, dua lampu, dan sensor suhu DHT11"
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className="aspect-video w-full object-cover"
              />
            </div>
          )}
        </div>
      )}

      {/* Skema Diagram Wiring Interaktif (SVG Dinamis) */}
      {(viewTab === 'both' || viewTab === 'schematic') && (
        <div className="mt-6 border-t border-[#DFCBB5] pt-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#3E2723]">
              Skema Jalur Pin Dinamis ({boardLabel})
            </span>
            <span className="font-mono text-[11px] text-[#6D4C3D]">
              Diperbarui otomatis sesuai pin Code Generator
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#C8AD90] bg-[#EFE2D1] p-3">
            <svg
              viewBox="0 0 640 310"
              className="h-auto min-w-[540px] w-full"
              role="img"
              aria-label={`Skema koneksi pin ${boardLabel} ke modul relay 2 channel, lampu 1, lampu 2, dan sensor suhu`}
            >
              {/* Microcontroller Block */}
              <rect
                x="18"
                y="34"
                width="164"
                height="242"
                rx="12"
                fill="#2B1B14"
                stroke="#4A2C1D"
                strokeWidth="1.5"
              />
              <text
                x="100"
                y="60"
                textAnchor="middle"
                className="fill-[#E6B17A] font-mono text-[12px] font-semibold"
              >
                {boardLabel} BOARD
              </text>
              <text
                x="100"
                y="76"
                textAnchor="middle"
                className="fill-[#C8AD90] font-mono text-[9.5px]"
              >
                WiFi AP: {config.apSsid.slice(0, 14) || 'kelas charlie'}
              </text>

              {/* MCU Pin Badges on Right Edge */}
              {[
                { label: power5VPin, y: 105, color: '#DC2626' },
                { label: 'GND', y: 135, color: '#8D6E63' },
                { label: `GPIO ${config.pinLampu1}`, y: 165, color: '#CA8A04' },
                { label: `GPIO ${config.pinLampu2}`, y: 195, color: '#0284C7' },
                { label: power3VPin, y: 225, color: '#EA580C' },
                { label: `GPIO ${config.pinSensor}`, y: 255, color: '#16A34A' },
              ].map((pin) => (
                <g key={pin.label}>
                  <rect
                    x="110"
                    y={pin.y - 10}
                    width="64"
                    height="20"
                    rx="5"
                    fill="#4A2C1D"
                  />
                  <text
                    x="142"
                    y={pin.y + 3.5}
                    textAnchor="middle"
                    className="fill-[#FAF3E8] font-mono text-[9.5px]"
                  >
                    {pin.label}
                  </text>
                  <circle cx="182" cy={pin.y} r="3.5" fill={pin.color} />
                </g>
              ))}

              {/* Relay 2-Channel Block */}
              <rect
                x="266"
                y="28"
                width="176"
                height="156"
                rx="12"
                fill="#FBF6EE"
                stroke="#C8AD90"
                strokeWidth="1.5"
              />
              <text
                x="354"
                y="52"
                textAnchor="middle"
                className="fill-[#3E2723] font-sans text-[11.5px] font-semibold"
              >
                Modul Relay 2 Channel (5V)
              </text>
              {[
                { label: 'VCC (5V)', y: 80 },
                { label: 'GND', y: 106 },
                { label: 'IN1 (Lampu 1)', y: 132 },
                { label: 'IN2 (Lampu 2)', y: 158 },
              ].map((p) => (
                <g key={p.label}>
                  <circle cx="266" cy={p.y} r="3.5" fill="#8C4A27" />
                  <text
                    x="278"
                    y={p.y + 3.5}
                    className="fill-[#4A2C1D] font-mono text-[10px]"
                  >
                    {p.label}
                  </text>
                </g>
              ))}

              {/* Jumper Wires: MCU -> Relay */}
              <path
                d="M 182 105 C 224 105, 224 80, 266 80"
                fill="none"
                stroke="#DC2626"
                strokeWidth="2.2"
              />
              <path
                d="M 182 135 C 232 135, 220 106, 266 106"
                fill="none"
                stroke="#2B1B14"
                strokeWidth="2.2"
              />
              <path
                d="M 182 165 C 226 165, 226 132, 266 132"
                fill="none"
                stroke="#CA8A04"
                strokeWidth="2.2"
              />
              <path
                d="M 182 195 C 236 195, 236 158, 266 158"
                fill="none"
                stroke="#0284C7"
                strokeWidth="2.2"
              />

              {/* Lampu 1 & Lampu 2 Output Blocks */}
              <rect
                x="504"
                y="34"
                width="118"
                height="58"
                rx="10"
                fill="#E8F3E8"
                stroke="#86B89A"
                strokeWidth="1.5"
              />
              <text
                x="563"
                y="58"
                textAnchor="middle"
                className="fill-[#166534] font-sans text-[11px] font-semibold"
              >
                Lampu 1
              </text>
              <text
                x="563"
                y="75"
                textAnchor="middle"
                className="fill-[#15803D] font-mono text-[9.5px]"
              >
                COM + NO (AC/DC)
              </text>

              <rect
                x="504"
                y="112"
                width="118"
                height="58"
                rx="10"
                fill="#FAF0D7"
                stroke="#D9B675"
                strokeWidth="1.5"
              />
              <text
                x="563"
                y="136"
                textAnchor="middle"
                className="fill-[#78350F] font-sans text-[11px] font-semibold"
              >
                Lampu 2
              </text>
              <text
                x="563"
                y="153"
                textAnchor="middle"
                className="fill-[#92400E] font-mono text-[9.5px]"
              >
                COM + NO (AC/DC)
              </text>

              {/* Relay -> Lamps */}
              <path
                d="M 442 74 L 504 63"
                fill="none"
                stroke="#15803D"
                strokeWidth="2"
                strokeDasharray="4 2"
              />
              <path
                d="M 442 140 L 504 141"
                fill="none"
                stroke="#8C4A27"
                strokeWidth="2"
                strokeDasharray="4 2"
              />

              {/* Sensor Suhu Block */}
              <rect
                x="266"
                y="204"
                width="176"
                height="86"
                rx="12"
                fill={hasDhtSensor ? '#FBF6EE' : '#E5D5C1'}
                stroke="#C8AD90"
                strokeWidth="1.5"
              />
              <text
                x="354"
                y="224"
                textAnchor="middle"
                className="fill-[#3E2723] font-sans text-[11px] font-semibold"
              >
                {hasDhtSensor
                  ? `Sensor Suhu (${sensorLabel})`
                  : 'Mode Simulasi Suhu'}
              </text>

              {hasDhtSensor ? (
                <>
                  {[
                    { label: 'VCC (3.3V)', y: 242 },
                    { label: 'DATA (OUT)', y: 258 },
                    { label: 'GND', y: 274 },
                  ].map((p) => (
                    <g key={p.label}>
                      <circle cx="266" cy={p.y} r="3.5" fill="#15803D" />
                      <text
                        x="278"
                        y={p.y + 3.5}
                        className="fill-[#4A2C1D] font-mono text-[10px]"
                      >
                        {p.label}
                      </text>
                    </g>
                  ))}

                  <path
                    d="M 182 225 C 224 225, 224 242, 266 242"
                    fill="none"
                    stroke="#EA580C"
                    strokeWidth="2.2"
                  />
                  <path
                    d="M 182 255 C 224 255, 224 258, 266 258"
                    fill="none"
                    stroke="#15803D"
                    strokeWidth="2.2"
                  />
                  <path
                    d="M 182 135 C 210 135, 210 274, 266 274"
                    fill="none"
                    stroke="#2B1B14"
                    strokeWidth="1.6"
                    strokeDasharray="3 2"
                  />
                </>
              ) : (
                <text
                  x="354"
                  y="254"
                  textAnchor="middle"
                  className="fill-[#6D4C3D] font-sans text-[10px]"
                >
                  Tidak perlu wiring sensor fisik
                </text>
              )}
            </svg>
          </div>
        </div>
      )}

      {/* Daftar Komponen */}
      <div className="mt-6 border-t border-[#DFCBB5] pt-5">
        <div className="mb-3 flex items-center gap-2">
          <Cpu className="h-4 w-4 text-[#8C4A27]" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-[#3E2723]">
            Daftar Komponen &amp; Tabel Pinout
          </h3>
        </div>

        <p className="mb-3 text-xs text-[#5D4037]">
          Komponen utama: 1x {boardLabel} DevKit · 1x Modul Relay 2 Channel 5V ·{' '}
          {hasDhtSensor ? `1x Sensor ${sensorLabel} · ` : ''}
          2x Lampu + Fitting · Kabel Jumper Male-Female · Kabel Power USB 5V.
        </p>

        <div className="overflow-x-auto rounded-xl border border-[#C8AD90] bg-[#FBF6EE]">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#C8AD90] bg-[#EFE2D1] text-[#3E2723]">
                <th className="px-3.5 py-2.5 font-semibold">Komponen</th>
                <th className="px-3.5 py-2.5 font-semibold">Pin Modul</th>
                <th className="px-3.5 py-2.5 font-semibold">Pin {boardLabel}</th>
                <th className="px-3.5 py-2.5 font-semibold">Kabel</th>
                <th className="px-3.5 py-2.5 font-semibold">Fungsi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5D3BE]">
              {pinRows.map((row, idx) => (
                <tr key={idx} className="hover:bg-[#F3E7D7]">
                  <td className="px-3.5 py-2.5 font-medium text-[#3E2723]">
                    {row.component}
                  </td>
                  <td className="px-3.5 py-2.5 font-mono text-[#5D4037]">
                    {row.modulePin}
                  </td>
                  <td className="px-3.5 py-2.5 font-mono font-semibold text-[#8C4A27]">
                    {row.boardPin}
                  </td>
                  <td className="px-3.5 py-2.5 text-[#4A2C1D]">
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full border border-black/15"
                        style={{ backgroundColor: row.dotColor }}
                        aria-hidden="true"
                      />
                      {row.wireColor}
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5 text-[#6D4C3D]">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Catatan Keselamatan Perakitan */}
      <div className="mt-5 flex items-start gap-3 rounded-xl border border-[#D9B675] bg-[#FAF0D7] px-4 py-3 text-xs text-[#78350F]">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-semibold">
            Keselamatan Perakitan Jalur Relay &amp; Listrik AC 220V
          </p>
          <p className="leading-relaxed">
            Pastikan sumber listrik utama dalam keadaan mati saat memasang kabel fasa ke terminal{' '}
            <code className="font-mono font-semibold">COM</code> dan{' '}
            <code className="font-mono font-semibold">NO</code> pada modul relay. Untuk pengujian awal yang aman, disarankan menggunakan lampu DC 5V/12V terlebih dahulu sebelum menghubungkan beban AC 220V.
          </p>
        </div>
      </div>
    </section>
  );
}
