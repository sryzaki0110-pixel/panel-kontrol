import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Copy,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { MQTT_BROKER_HOST, MQTT_TOPICS } from '../hooks/useSmartHomeMqtt';
import type { ConnectionStatus, MqttLogEntry } from '../types/smartHome';

interface SimulatorDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  connectionStatus: ConnectionStatus;
  logs: MqttLogEntry[];
  onPublishRaw: (
    topic: string,
    payload: string,
    options: { qos: 0 | 1; retain: boolean }
  ) => boolean;
  onClearLogs: () => void;
}

const TEMP_PRESETS = ['24.0', '28.5', '29.4', '32.8'];
const CLI_SNIPPET = `mosquitto_pub -h ${MQTT_BROKER_HOST} -t "${MQTT_TOPICS.suhu}" -m "29.4"`;

function formatLogTime(date: Date): string {
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function SimulatorDrawer({
  isOpen,
  onClose,
  connectionStatus,
  logs,
  onPublishRaw,
  onClearLogs,
}: SimulatorDrawerProps) {
  const [customTemp, setCustomTemp] = useState('29.4');
  const [copied, setCopied] = useState(false);

  const isConnected = connectionStatus === 'connected';

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmitTemp = (event: FormEvent) => {
    event.preventDefault();
    if (!isConnected) return;
    onPublishRaw(MQTT_TOPICS.suhu, customTemp.trim(), {
      qos: 0,
      retain: true,
    });
  };

  const handleCopyCli = async () => {
    try {
      await navigator.clipboard.writeText(CLI_SNIPPET);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="simulator-drawer-title"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Tutup simulator"
        onClick={onClose}
        className="fixed inset-0 bg-[#2B1B14]/35 backdrop-blur-[1px] transition-opacity duration-150"
      />

      {/* Drawer Panel */}
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[#C8AD90] bg-[#F7EFE4]">
        <div className="flex items-center justify-between gap-4 border-b border-[#DFCBB5] bg-[#F1E4D3] px-6 py-4">
          <div>
            <h2
              id="simulator-drawer-title"
              className="font-display text-base font-semibold text-[#3E2723]"
            >
              Simulator Perangkat MQTT
            </h2>
            <p className="mt-0.5 text-xs text-[#6D4C3D]">
              Uji pengiriman pesan nyata melalui {MQTT_BROKER_HOST}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel simulator"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#C8AD90] bg-[#F7EFE4] text-[#5D4037] transition-colors duration-150 hover:bg-[#EAD7C0] hover:text-[#3E2723]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {!isConnected && (
            <p className="rounded-lg border border-[#D9B675] bg-[#FAF0D7] px-3 py-2 text-xs text-[#78350F]">
              Menunggu koneksi broker aktif sebelum mengirim pesan simulasi.
            </p>
          )}

          {/* Simulasi Sensor Suhu */}
          <section className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#3E2723]">
                Simulasi Sensor Suhu
              </h3>
              <span className="font-mono text-[11px] text-[#6D4C3D]">
                {MQTT_TOPICS.suhu}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {TEMP_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={!isConnected}
                  onClick={() => {
                    setCustomTemp(preset);
                    onPublishRaw(MQTT_TOPICS.suhu, preset, {
                      qos: 0,
                      retain: true,
                    });
                  }}
                  className="min-h-[40px] whitespace-nowrap rounded-lg border border-[#C8AD90] bg-[#EFE2D1] px-2.5 py-1.5 font-mono text-xs font-medium text-[#4A2C1D] tabular-nums transition-colors duration-150 hover:bg-[#E5D1B8] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {preset} °C
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmitTemp} className="flex items-center gap-2">
              <input
                type="text"
                value={customTemp}
                onChange={(e) => setCustomTemp(e.target.value)}
                aria-label="Nilai suhu simulasi"
                placeholder="Misal: 29.4"
                className="min-h-[42px] w-full rounded-lg border border-[#C8AD90] bg-[#FBF6EE] px-3 py-2 font-mono text-sm text-[#3E2723] placeholder:text-[#9C7D6B] focus:border-[#8C4A27] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!isConnected}
                className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#8C4A27] px-4 py-2 text-xs font-semibold text-[#FAF3E8] transition-colors duration-150 hover:bg-[#733A1C] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                Kirim Suhu
              </button>
            </form>

            <button
              type="button"
              disabled={!isConnected}
              onClick={() =>
                onPublishRaw(MQTT_TOPICS.suhu, 'error_sensor', {
                  qos: 0,
                  retain: false,
                })
              }
              className="w-full min-h-[38px] whitespace-nowrap rounded-lg border border-[#D9B675] bg-[#FAF0D7] px-3 py-1.5 text-xs font-medium text-[#78350F] transition-colors duration-150 hover:bg-[#F5E4B8] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Uji Payload Tidak Valid (&quot;error_sensor&quot;)
            </button>
          </section>

          {/* Simulasi Perintah Eksternal Perangkat */}
          <section className="space-y-3 border-t border-[#DFCBB5] pt-5">
            <h3 className="text-sm font-semibold text-[#3E2723]">
              Simulasi Status Perangkat via Broker
            </h3>
            <div className="space-y-2.5">
              {(
                [
                  { key: 'lampu1', label: 'Lampu 1 (Ruangan)' },
                  { key: 'lampu2', label: 'Lampu 2 (Belajar)' },
                  { key: 'ac', label: 'AC Ruangan' },
                  { key: 'komputer', label: 'Komputer Meja (NUGI)' },
                ] as const
              ).map(({ key, label }) => (
                <div
                  key={key}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#C8AD90] bg-[#EFE2D1] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#3E2723]">
                      {label}
                    </div>
                    <div className="truncate font-mono text-[11px] text-[#6D4C3D]">
                      {MQTT_TOPICS[key]}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!isConnected}
                      onClick={() =>
                        onPublishRaw(MQTT_TOPICS[key], 'ON', {
                          qos: 1,
                          retain: true,
                        })
                      }
                      className="min-h-[36px] whitespace-nowrap rounded-lg border border-[#C8AD90] bg-[#FBF6EE] px-3 py-1 text-xs font-semibold text-[#15803D] transition-colors duration-150 hover:bg-[#E8F3E8] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      ON
                    </button>
                    <button
                      type="button"
                      disabled={!isConnected}
                      onClick={() =>
                        onPublishRaw(MQTT_TOPICS[key], 'OFF', {
                          qos: 1,
                          retain: true,
                        })
                      }
                      className="min-h-[36px] whitespace-nowrap rounded-lg border border-[#C8AD90] bg-[#FBF6EE] px-3 py-1 text-xs font-semibold text-[#5D3A29] transition-colors duration-150 hover:bg-[#E5D1B8] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      OFF
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Contoh Perintah CLI */}
          <section className="space-y-2 border-t border-[#DFCBB5] pt-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#3E2723]">
                Uji via Mosquitto CLI
              </h3>
              <button
                type="button"
                onClick={handleCopyCli}
                className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-[#8C4A27] hover:text-[#5D3A29]"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Salin
                  </>
                )}
              </button>
            </div>
            <pre className="overflow-x-auto rounded-lg border border-[#C8AD90] bg-[#EFE2D1] p-3 font-mono text-[11px] leading-relaxed text-[#3E2723]">
              {CLI_SNIPPET}
            </pre>
          </section>

          {/* Log Pesan MQTT */}
          <section className="space-y-3 border-t border-[#DFCBB5] pt-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#3E2723]">
                Log Pesan MQTT ({logs.length})
              </h3>
              {logs.length > 0 && (
                <button
                  type="button"
                  onClick={onClearLogs}
                  className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-[#6D4C3D] hover:text-[#3E2723]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Bersihkan
                </button>
              )}
            </div>

            {logs.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[#C8AD90] bg-[#EFE2D1] px-3 py-4 text-center text-xs text-[#6D4C3D]">
                Belum ada lalu lintas pesan MQTT tercatat pada sesi ini.
              </p>
            ) : (
              <div className="divide-y divide-[#DFCBB5] rounded-xl border border-[#C8AD90] bg-[#FBF6EE]">
                {logs.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-start justify-between gap-3 px-3 py-2.5 text-xs"
                  >
                    <div className="flex min-w-0 items-start gap-2">
                      {entry.direction === 'in' ? (
                        <ArrowDownLeft
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803D]"
                          aria-label="Pesan masuk"
                        />
                      ) : (
                        <ArrowUpRight
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8C4A27]"
                          aria-label="Pesan keluar"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="truncate font-mono text-[11px] text-[#6D4C3D]">
                          {entry.topic}
                        </div>
                        <div className="mt-0.5 font-mono font-medium text-[#3E2723]">
                          {entry.payload}
                          {entry.retained && (
                            <span className="ml-2 font-sans text-[11px] font-normal text-[#6D4C3D]">
                              · retained
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-[#6D4C3D] tabular-nums">
                      {formatLogTime(entry.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}
