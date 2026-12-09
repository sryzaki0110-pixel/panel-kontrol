import { useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  EyeOff,
  RotateCcw,
  Wifi,
} from 'lucide-react';
import {
  DEFAULT_GENERATOR_CONFIG,
  generateArduinoCode,
  type AccessPointMode,
  type BoardType,
  type CodeGeneratorConfig,
  type SensorSource,
} from '../utils/arduinoCodeGenerator';

interface CodeGeneratorSectionProps {
  config: CodeGeneratorConfig;
  onChange: (nextConfig: CodeGeneratorConfig) => void;
}

export function CodeGeneratorSection({
  config,
  onChange,
}: CodeGeneratorSectionProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [showUpstreamPassword, setShowUpstreamPassword] = useState(false);
  const [copied, setCopied] = useState(false);

  const generatedCode = useMemo(() => generateArduinoCode(config), [config]);

  const updateField = <K extends keyof CodeGeneratorConfig>(
    key: K,
    value: CodeGeneratorConfig[K]
  ) => {
    onChange({ ...config, [key]: value });
  };

  const handleResetAccessPoint = () => {
    onChange({
      ...config,
      apSsid: DEFAULT_GENERATOR_CONFIG.apSsid,
      apPassword: DEFAULT_GENERATOR_CONFIG.apPassword,
    });
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(generatedCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadIno = () => {
    const blob = new Blob([generatedCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `smart_home_${config.board}_mqtt.ino`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const passwordTooShort =
    config.apPassword.length > 0 && config.apPassword.length < 8;

  return (
    <section
      aria-label="Code Generator dan Pengaturan Access Point"
      className="rounded-2xl border border-[#C8AD90] bg-[#F7EFE4] p-6 sm:p-8"
    >
      {/* Header Bagian */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold tracking-tight text-[#3E2723]">
            Code Generator Mikrokontroler
          </h2>
          <p className="mt-1 text-xs text-[#6D4C3D]">
            Hasilkan kode Arduino (.ino) dengan pengaturan Access Point dan topik MQTT yang sinkron.
          </p>
        </div>

        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#C8AD90] bg-[#EAD7C0] text-[#8C4A27]"
          aria-hidden="true"
        >
          <Code2 className="h-5 w-5" />
        </div>
      </div>

      {/* Pengaturan Access Point */}
      <div className="mt-6 border-t border-[#DFCBB5] pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wifi className="h-4 w-4 text-[#8C4A27]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#3E2723]">
              Konfigurasi Access Point
            </h3>
          </div>

          <button
            type="button"
            onClick={handleResetAccessPoint}
            className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[#8C4A27] hover:text-[#5D3A29]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Default
          </button>
        </div>

        {/* Mode Access Point */}
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(
            [
              {
                id: 'sta',
                label: 'Hubungkan ke Access Point (STA)',
              },
              {
                id: 'ap_sta',
                label: 'Pancarkan SoftAP + WiFi (AP_STA)',
              },
            ] as const
          ).map((mode) => {
            const active = config.apMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => updateField('apMode', mode.id as AccessPointMode)}
                className={`min-h-[40px] whitespace-nowrap rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors duration-150 ${
                  active
                    ? 'border-[#8C4A27] bg-[#EAD7C0] text-[#3E2723]'
                    : 'border-[#C8AD90] bg-[#EFE2D1] text-[#5D4037] hover:bg-[#E5D1B8]'
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>

        {/* Input SSID & Password Access Point */}
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="ap-ssid-input"
              className="block text-xs font-medium text-[#4A2C1D]"
            >
              Nama Access Point (SSID)
            </label>
            <input
              id="ap-ssid-input"
              type="text"
              value={config.apSsid}
              onChange={(e) => updateField('apSsid', e.target.value)}
              placeholder="kelas charlie"
              className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#C8AD90] bg-[#FBF6EE] px-3 py-2 font-mono text-sm text-[#3E2723] placeholder:text-[#9C7D6B] focus:border-[#8C4A27] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="ap-password-input"
              className="block text-xs font-medium text-[#4A2C1D]"
            >
              Password Access Point
            </label>
            <div className="relative mt-1.5">
              <input
                id="ap-password-input"
                type={showPassword ? 'text' : 'password'}
                value={config.apPassword}
                onChange={(e) => updateField('apPassword', e.target.value)}
                placeholder="12345678"
                className="min-h-[42px] w-full rounded-xl border border-[#C8AD90] bg-[#FBF6EE] py-2 pr-10 pl-3 font-mono text-sm text-[#3E2723] placeholder:text-[#9C7D6B] focus:border-[#8C4A27] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={
                  showPassword ? 'Sembunyikan password' : 'Tampilkan password'
                }
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-[#6D4C3D] hover:text-[#3E2723]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {passwordTooShort && (
              <p className="mt-1 text-[11px] text-[#9A3412]">
                WPA2 umumnya membutuhkan minimal 8 karakter.
              </p>
            )}
          </div>
        </div>

        {/* WiFi Upstream opsional ketika mode AP_STA */}
        {config.apMode === 'ap_sta' && (
          <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[#DFCBB5] pt-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="upstream-ssid-input"
                className="block text-xs font-medium text-[#4A2C1D]"
              >
                WiFi Upstream (Internet Broker)
              </label>
              <input
                id="upstream-ssid-input"
                type="text"
                value={config.upstreamSsid}
                onChange={(e) => updateField('upstreamSsid', e.target.value)}
                placeholder="WiFi_Utama"
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#C8AD90] bg-[#FBF6EE] px-3 py-2 font-mono text-sm text-[#3E2723] focus:border-[#8C4A27] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="upstream-password-input"
                className="block text-xs font-medium text-[#4A2C1D]"
              >
                Password WiFi Upstream
              </label>
              <div className="relative mt-1.5">
                <input
                  id="upstream-password-input"
                  type={showUpstreamPassword ? 'text' : 'password'}
                  value={config.upstreamPassword}
                  onChange={(e) => updateField('upstreamPassword', e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#C8AD90] bg-[#FBF6EE] py-2 pr-10 pl-3 font-mono text-sm text-[#3E2723] focus:border-[#8C4A27] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowUpstreamPassword((prev) => !prev)}
                  aria-label={
                    showUpstreamPassword
                      ? 'Sembunyikan password upstream'
                      : 'Tampilkan password upstream'
                  }
                  className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-[#6D4C3D] hover:text-[#3E2723]"
                >
                  {showUpstreamPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Parameter Hardware & Pin GPIO */}
      <div className="mt-5 border-t border-[#DFCBB5] pt-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <span className="block text-xs font-medium text-[#4A2C1D]">
              Target Board
            </span>
            <div className="mt-1.5 flex items-center gap-2">
              {(['esp32', 'esp8266'] as const).map((board) => (
                <button
                  key={board}
                  type="button"
                  onClick={() => updateField('board', board as BoardType)}
                  className={`min-h-[40px] flex-1 whitespace-nowrap rounded-xl border px-3 py-1.5 font-mono text-xs font-semibold uppercase transition-colors duration-150 ${
                    config.board === board
                      ? 'border-[#8C4A27] bg-[#8C4A27] text-[#FAF3E8]'
                      : 'border-[#C8AD90] bg-[#EFE2D1] text-[#4A2C1D] hover:bg-[#E5D1B8]'
                  }`}
                >
                  {board}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="sensor-source-select"
              className="block text-xs font-medium text-[#4A2C1D]"
            >
              Sumber Sensor Suhu
            </label>
            <select
              id="sensor-source-select"
              value={config.sensorSource}
              onChange={(e) =>
                updateField('sensorSource', e.target.value as SensorSource)
              }
              className="mt-1.5 min-h-[40px] w-full rounded-xl border border-[#C8AD90] bg-[#FBF6EE] px-3 py-2 text-xs font-medium text-[#3E2723] focus:border-[#8C4A27] focus:outline-none"
            >
              <option value="dht11">Sensor DHT11</option>
              <option value="dht22">Sensor DHT22</option>
              <option value="simulation">Simulasi Internal (Tanpa Sensor)</option>
            </select>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-3">
          <div>
            <label
              htmlFor="pin-lampu1"
              className="block text-xs font-medium text-[#4A2C1D]"
            >
              Pin Lampu 1
            </label>
            <input
              id="pin-lampu1"
              type="number"
              min={0}
              max={39}
              value={config.pinLampu1}
              onChange={(e) =>
                updateField('pinLampu1', Math.max(0, Number(e.target.value) || 0))
              }
              className="mt-1.5 min-h-[40px] w-full rounded-xl border border-[#C8AD90] bg-[#FBF6EE] px-3 py-1.5 font-mono text-sm text-[#3E2723] tabular-nums focus:border-[#8C4A27] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="pin-lampu2"
              className="block text-xs font-medium text-[#4A2C1D]"
            >
              Pin Lampu 2
            </label>
            <input
              id="pin-lampu2"
              type="number"
              min={0}
              max={39}
              value={config.pinLampu2}
              onChange={(e) =>
                updateField('pinLampu2', Math.max(0, Number(e.target.value) || 0))
              }
              className="mt-1.5 min-h-[40px] w-full rounded-xl border border-[#C8AD90] bg-[#FBF6EE] px-3 py-1.5 font-mono text-sm text-[#3E2723] tabular-nums focus:border-[#8C4A27] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="pin-sensor"
              className="block text-xs font-medium text-[#4A2C1D]"
            >
              Pin Sensor Suhu
            </label>
            <input
              id="pin-sensor"
              type="number"
              min={0}
              max={39}
              disabled={config.sensorSource === 'simulation'}
              value={config.pinSensor}
              onChange={(e) =>
                updateField('pinSensor', Math.max(0, Number(e.target.value) || 0))
              }
              className="mt-1.5 min-h-[40px] w-full rounded-xl border border-[#C8AD90] bg-[#FBF6EE] px-3 py-1.5 font-mono text-sm text-[#3E2723] tabular-nums focus:border-[#8C4A27] focus:outline-none disabled:bg-[#EFE2D1] disabled:text-[#8D6E63]"
            />
          </div>
        </div>
      </div>

      {/* Pratinjau Kode & Aksi Salin / Unduh */}
      <div className="mt-6 border-t border-[#DFCBB5] pt-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs font-medium text-[#4A2C1D]">
            smart_home_{config.board}_mqtt.ino
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#C8AD90] bg-[#EFE2D1] px-3 py-1.5 text-xs font-semibold text-[#4A2C1D] transition-colors duration-150 hover:bg-[#E5D1B8]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                  Tersalin
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Salin Kode
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadIno}
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#8C4A27] px-3 py-1.5 text-xs font-semibold text-[#FAF3E8] transition-colors duration-150 hover:bg-[#733A1C]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Unduh .ino
            </button>
          </div>
        </div>

        <pre className="max-h-80 overflow-auto rounded-xl border border-[#4A2C1D] bg-[#2B1B14] p-4 font-mono text-xs leading-relaxed text-[#F7EAD9]">
          <code>{generatedCode}</code>
        </pre>
      </div>
    </section>
  );
}
