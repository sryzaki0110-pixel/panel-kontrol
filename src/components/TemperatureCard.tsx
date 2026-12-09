import { useState } from 'react';
import { AlertCircle, Thermometer } from 'lucide-react';
import { MQTT_TOPICS } from '../hooks/useSmartHomeMqtt';
import type { TemperatureState } from '../types/smartHome';

interface TemperatureCardProps {
  temperature: TemperatureState;
}

function formatTimestamp(date: Date): string {
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let path = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const current = points[i];
    const next = points[i + 1];
    const controlX = ((current.x + next.x) / 2).toFixed(2);
    path += ` C ${controlX} ${current.y.toFixed(2)}, ${controlX} ${next.y.toFixed(2)}, ${next.x.toFixed(2)} ${next.y.toFixed(2)}`;
  }
  return path;
}

export function TemperatureCard({ temperature }: TemperatureCardProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const hasReading = temperature.value !== null;
  const formattedValue = hasReading ? temperature.value!.toFixed(1) : '--';
  const history = temperature.history;

  const stats =
    history.length > 0
      ? {
          min: Math.min(...history.map((p) => p.value)),
          max: Math.max(...history.map((p) => p.value)),
          avg:
            history.reduce((sum, p) => sum + p.value, 0) / history.length,
        }
      : null;

  const svgWidth = 560;
  const svgHeight = 164;
  const padLeft = 42;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 26;
  const plotWidth = svgWidth - padLeft - padRight;
  const plotHeight = svgHeight - padTop - padBottom;

  const rawMin = stats ? stats.min : 20;
  const rawMax = stats ? stats.max : 35;
  const spread = Math.max(rawMax - rawMin, 2);
  const yMin = Math.floor((rawMin - spread * 0.25) * 10) / 10;
  const yMax = Math.ceil((rawMax + spread * 0.25) * 10) / 10;
  const yMid = (yMin + yMax) / 2;

  const coords = history.map((point, idx) => {
    const x =
      history.length === 1
        ? padLeft + plotWidth / 2
        : padLeft + (idx / (history.length - 1)) * plotWidth;
    const ratio = yMax === yMin ? 0.5 : (point.value - yMin) / (yMax - yMin);
    const y = padTop + plotHeight - ratio * plotHeight;
    return { x, y, point };
  });

  const linePath = buildSmoothPath(coords);
  const areaPath =
    coords.length >= 2
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(2)} ${(padTop + plotHeight).toFixed(2)} L ${coords[0].x.toFixed(2)} ${(padTop + plotHeight).toFixed(2)} Z`
      : '';

  const activePoint =
    hoveredIndex !== null && coords[hoveredIndex]
      ? coords[hoveredIndex].point
      : history.length > 0
        ? history[history.length - 1]
        : null;

  return (
    <section
      aria-label="Monitoring Suhu Ruangan"
      className="rounded-2xl border border-[#C8AD90] bg-[#F7EFE4] p-6 sm:p-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold tracking-tight text-[#3E2723]">
            Monitoring Suhu Ruangan
          </h2>
          <p className="mt-1 font-mono text-xs text-[#6D4C3D]">
            {MQTT_TOPICS.suhu}
          </p>
        </div>

        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#C8AD90] bg-[#EAD7C0] text-[#8C4A27]"
          aria-hidden="true"
        >
          <Thermometer className="h-5 w-5" />
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-baseline gap-2">
          <span
            data-testid="temperature-value"
            className="font-mono text-[44px] leading-none font-semibold tracking-tight text-[#3E2723] tabular-nums sm:text-5xl"
          >
            {formattedValue}
          </span>
          <span className="font-display text-2xl font-semibold text-[#8C4A27]">
            °C
          </span>
        </div>

        {stats && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5D4037] tabular-nums">
            <span>
              Min <strong className="font-mono font-semibold text-[#3E2723]">{stats.min.toFixed(1)}°</strong>
            </span>
            <span className="text-[#B69574]" aria-hidden="true">·</span>
            <span>
              Rata-rata <strong className="font-mono font-semibold text-[#3E2723]">{stats.avg.toFixed(1)}°</strong>
            </span>
            <span className="text-[#B69574]" aria-hidden="true">·</span>
            <span>
              Maks <strong className="font-mono font-semibold text-[#3E2723]">{stats.max.toFixed(1)}°</strong>
            </span>
          </div>
        )}
      </div>

      {/* Grafik Suhu Real-Time */}
      <div className="mt-6 border-t border-[#DFCBB5] pt-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#4A2C1D]">
            Grafik Riwayat Suhu ({history.length} pembacaan)
          </span>
          {activePoint && (
            <span className="font-mono text-xs text-[#8C4A27] tabular-nums">
              {activePoint.value.toFixed(1)} °C · {formatTimestamp(activePoint.timestamp)}
            </span>
          )}
        </div>

        {history.length === 0 ? (
          <div className="flex h-32 items-center justify-center rounded-xl border border-dashed border-[#C8AD90] bg-[#EFE2D1] px-4 text-center text-xs text-[#6D4C3D]">
            Menunggu data suhu masuk untuk menampilkan grafik tren real-time.
          </div>
        ) : (
          <div className="w-full">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="h-40 w-full overflow-visible"
              role="img"
              aria-label="Grafik tren suhu ruangan real-time"
              onMouseLeave={() => setHoveredIndex(null)}
            >
              <defs>
                <linearGradient id="caramelTempGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#B85D2B" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#B85D2B" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {[
                { val: yMax, y: padTop },
                { val: yMid, y: padTop + plotHeight / 2 },
                { val: yMin, y: padTop + plotHeight },
              ].map((tick, idx) => (
                <g key={idx}>
                  <line
                    x1={padLeft}
                    y1={tick.y}
                    x2={svgWidth - padRight}
                    y2={tick.y}
                    stroke="#DFCBB5"
                    strokeWidth="1"
                    strokeDasharray={idx === 2 ? undefined : '3 3'}
                  />
                  <text
                    x={padLeft - 8}
                    y={tick.y + 3.5}
                    textAnchor="end"
                    className="fill-[#6D4C3D] font-mono text-[10px] tabular-nums"
                  >
                    {tick.val.toFixed(1)}°
                  </text>
                </g>
              ))}

              {areaPath && <path d={areaPath} fill="url(#caramelTempGradient)" />}

              {coords.length >= 2 && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#8C4A27"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {coords.map(({ x, y, point }, idx) => {
                const isLatest = idx === coords.length - 1;
                const isHovered = hoveredIndex === idx;
                return (
                  <g key={`${point.timestamp.getTime()}-${idx}`}>
                    {(isLatest || isHovered) && (
                      <circle
                        cx={x}
                        cy={y}
                        r={isHovered ? 7 : 6}
                        fill="#DFB68C"
                        opacity="0.75"
                      />
                    )}
                    <circle
                      cx={x}
                      cy={y}
                      r={isLatest || isHovered ? 3.5 : 2.5}
                      fill={isLatest || isHovered ? '#7C3A1D' : '#C26D3A'}
                      stroke="#F7EFE4"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={x}
                      cy={y}
                      r={12}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIndex(idx)}
                      onFocus={() => setHoveredIndex(idx)}
                      tabIndex={0}
                      aria-label={`Suhu ${point.value.toFixed(1)} derajat Celsius pada ${formatTimestamp(point.timestamp)}`}
                    />
                  </g>
                );
              })}

              {history.length >= 1 && (
                <text
                  x={padLeft}
                  y={svgHeight - 6}
                  textAnchor="start"
                  className="fill-[#6D4C3D] font-mono text-[10px] tabular-nums"
                >
                  {formatTimestamp(history[0].timestamp)}
                </text>
              )}
              {history.length >= 2 && (
                <text
                  x={svgWidth - padRight}
                  y={svgHeight - 6}
                  textAnchor="end"
                  className="fill-[#6D4C3D] font-mono text-[10px] tabular-nums"
                >
                  {formatTimestamp(history[history.length - 1].timestamp)}
                </text>
              )}
            </svg>

            {history.length === 1 && (
              <p className="mt-1 text-center text-[11px] text-[#6D4C3D]">
                Menunggu pembacaan kedua untuk menghubungkan garis grafik.
              </p>
            )}
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#DFCBB5] pt-4 text-xs text-[#6D4C3D]">
        <span className="font-mono tabular-nums">
          {temperature.lastUpdated
            ? `Terakhir diperbarui: ${formatTimestamp(temperature.lastUpdated)}`
            : 'Terakhir diperbarui: Menunggu data sensor'}
        </span>

        {hasReading && (
          <span className="text-[#5D4037]">Pembaruan langsung (QoS 0)</span>
        )}
      </div>

      {temperature.invalidPayload !== null && (
        <div
          role="status"
          className="mt-3 flex items-start gap-2 rounded-lg border border-[#D9B675] bg-[#FAF0D7] px-3 py-2 text-xs text-[#78350F]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Payload sensor tidak valid (<code className="font-mono">{temperature.invalidPayload}</code>) diabaikan. Nilai valid terakhir tetap dipertahankan.
          </span>
        </div>
      )}
    </section>
  );
}
