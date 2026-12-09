import { AirVent, Loader2, Minus, Plus } from 'lucide-react';
import { MQTT_TOPICS } from '../hooks/useSmartHomeMqtt';
import type { AcState, ConnectionStatus, LampPower } from '../types/smartHome';

interface AcControlCardProps {
  ac: AcState;
  connectionStatus: ConnectionStatus;
  onCommand: (command: LampPower) => void;
  onTargetTempChange: (temp: number) => void;
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function AcControlCard({
  ac,
  connectionStatus,
  onCommand,
  onTargetTempChange,
}: AcControlCardProps) {
  const isConnected = connectionStatus === 'connected';
  const isOn = ac.status === 'ON';
  const isOff = ac.status === 'OFF';

  const statusText = isOn
    ? `ON · ${ac.targetTemp}°C`
    : isOff
      ? 'OFF'
      : 'Menunggu broker';

  const statusColorClass = isOn
    ? 'text-[#15803D]'
    : isOff
      ? 'text-[#5D4037]'
      : 'text-[#7A5C4D]';

  return (
    <section
      aria-label="Kontrol AC Ruangan"
      className="rounded-2xl border border-[#C8AD90] bg-[#F7EFE4] p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Sisi Kiri: Identitas AC + Status */}
        <div className="flex min-w-0 items-start gap-3.5 sm:items-center">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors duration-150 ${
              isOn
                ? 'border-[#86B89A] bg-[#E8F3E8] text-[#15803D]'
                : 'border-[#C8AD90] bg-[#EAD7C0] text-[#7C3A1D]'
            }`}
            aria-hidden="true"
          >
            <AirVent className="h-5 w-5" />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
              <h3 className="font-display text-base font-semibold text-[#3E2723]">
                AC Ruangan
              </h3>
              <span className="text-[#B69574]" aria-hidden="true">
                ·
              </span>
              <span
                data-testid="status-ac"
                className={`font-mono text-sm font-semibold tabular-nums ${statusColorClass}`}
              >
                {statusText}
              </span>
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6D4C3D]">
              <span className="truncate font-mono">{MQTT_TOPICS.ac}</span>
              {ac.lastUpdated && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {formatTime(ac.lastUpdated)}
                  </span>
                </>
              )}
            </div>

            {ac.isPending && (
              <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-[#8C4A27]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Mengirim perintah {ac.pendingTarget} ke broker...
              </p>
            )}
          </div>
        </div>

        {/* Sisi Kanan: Kontrol Suhu Target + Tombol ON/OFF */}
        <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
          <div className="flex items-center rounded-xl border border-[#C8AD90] bg-[#EFE2D1] p-1">
            <button
              type="button"
              onClick={() => onTargetTempChange(ac.targetTemp - 1)}
              disabled={ac.targetTemp <= 16}
              aria-label="Turunkan suhu AC"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#4A2C1D] transition-colors hover:bg-[#E5D1B8] disabled:opacity-40"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[44px] text-center font-mono text-xs font-semibold text-[#3E2723] tabular-nums">
              {ac.targetTemp}°C
            </span>
            <button
              type="button"
              onClick={() => onTargetTempChange(ac.targetTemp + 1)}
              disabled={ac.targetTemp >= 30}
              aria-label="Naikkan suhu AC"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#4A2C1D] transition-colors hover:bg-[#E5D1B8] disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex flex-1 items-center gap-2 sm:flex-none">
            <button
              type="button"
              disabled={!isConnected || ac.isPending}
              onClick={() => onCommand('ON')}
              aria-pressed={isOn}
              className={`min-h-[44px] min-w-[72px] flex-1 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none ${
                isOn
                  ? 'bg-[#15803D] text-[#FAF3E8]'
                  : 'border border-[#C8AD90] bg-[#EFE2D1] text-[#3E2723] hover:bg-[#E5D1B8]'
              }`}
            >
              ON
            </button>

            <button
              type="button"
              disabled={!isConnected || ac.isPending}
              onClick={() => onCommand('OFF')}
              aria-pressed={isOff}
              className={`min-h-[44px] min-w-[72px] flex-1 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5D3A29] disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none ${
                isOff
                  ? 'bg-[#5D3A29] text-[#FAF3E8]'
                  : 'border border-[#C8AD90] bg-[#EFE2D1] text-[#3E2723] hover:bg-[#E5D1B8]'
              }`}
            >
              OFF
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
