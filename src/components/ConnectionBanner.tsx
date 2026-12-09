import { AlertTriangle, CheckCircle2, Loader2, RefreshCw } from 'lucide-react';
import { MQTT_BROKER_URL } from '../hooks/useSmartHomeMqtt';
import type { ConnectionStatus } from '../types/smartHome';

interface ConnectionBannerProps {
  status: ConnectionStatus;
  errorMessage: string | null;
  onReconnect: () => void;
}

export function ConnectionBanner({
  status,
  errorMessage,
  onReconnect,
}: ConnectionBannerProps) {
  const isConnected = status === 'connected';
  const isConnecting = status === 'connecting';

  const containerStyle = isConnected
    ? 'border-[#86B89A] bg-[#E8F3E8]'
    : isConnecting
      ? 'border-[#D9B675] bg-[#FAF0D7]'
      : 'border-[#DC9A9A] bg-[#FBE7E4]';

  const statusLabel = isConnected
    ? 'Terhubung'
    : isConnecting
      ? 'Menghubungkan'
      : 'Terputus / Error';

  const statusTextColor = isConnected
    ? 'text-[#166534]'
    : isConnecting
      ? 'text-[#92400E]'
      : 'text-[#991B1B]';

  return (
    <section
      aria-live="polite"
      aria-label="Status koneksi broker MQTT"
      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors duration-150 ${containerStyle}`}
    >
      <div className="flex min-w-0 items-center gap-3">
        {isConnected ? (
          <CheckCircle2
            className="h-5 w-5 shrink-0 text-[#15803D]"
            aria-hidden="true"
          />
        ) : isConnecting ? (
          <Loader2
            className="h-5 w-5 shrink-0 animate-spin text-[#B45309]"
            aria-hidden="true"
          />
        ) : (
          <AlertTriangle
            className="h-5 w-5 shrink-0 text-[#B91C1C]"
            aria-hidden="true"
          />
        )}

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
            <span className={`font-semibold ${statusTextColor}`}>
              {statusLabel}
            </span>
            <span className="text-[#8D6E63]" aria-hidden="true">
              ·
            </span>
            <span className="truncate font-mono text-xs text-[#5D4037]">
              {MQTT_BROKER_URL}
            </span>
          </div>
          {status === 'disconnected' && errorMessage && (
            <p className="mt-0.5 text-xs text-[#991B1B]">{errorMessage}</p>
          )}
        </div>
      </div>

      {status === 'disconnected' && (
        <button
          type="button"
          onClick={onReconnect}
          className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DC9A9A] bg-[#F7EFE4] px-3 py-1.5 text-xs font-medium text-[#991B1B] transition-colors duration-150 hover:bg-[#F3E4D5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B91C1C]"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Hubungkan Ulang
        </button>
      )}
    </section>
  );
}
