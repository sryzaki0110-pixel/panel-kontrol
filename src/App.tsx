import { useEffect, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { CodeGeneratorSection } from './components/CodeGeneratorSection';
import { ConnectionBanner } from './components/ConnectionBanner';
import { LampControlCard } from './components/LampControlCard';
import { SimulatorDrawer } from './components/SimulatorDrawer';
import { TemperatureCard } from './components/TemperatureCard';
import { WiringGuideSection } from './components/WiringGuideSection';
import {
  MQTT_BROKER_HOST,
  MQTT_TOPICS,
  useSmartHomeMqtt,
} from './hooks/useSmartHomeMqtt';
import {
  DEFAULT_GENERATOR_CONFIG,
  type CodeGeneratorConfig,
} from './utils/arduinoCodeGenerator';

const GENERATOR_STORAGE_KEY = 'smart_home_code_generator_config_v1';

function loadSavedGeneratorConfig(): CodeGeneratorConfig {
  try {
    const raw = localStorage.getItem(GENERATOR_STORAGE_KEY);
    if (!raw) return DEFAULT_GENERATOR_CONFIG;
    const parsed = JSON.parse(raw) as Partial<CodeGeneratorConfig>;
    return {
      ...DEFAULT_GENERATOR_CONFIG,
      ...parsed,
    };
  } catch {
    return DEFAULT_GENERATOR_CONFIG;
  }
}

export default function App() {
  const [isSimulatorOpen, setIsSimulatorOpen] = useState(false);
  const [generatorConfig, setGeneratorConfig] = useState<CodeGeneratorConfig>(
    loadSavedGeneratorConfig
  );

  useEffect(() => {
    try {
      localStorage.setItem(
        GENERATOR_STORAGE_KEY,
        JSON.stringify(generatorConfig)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [generatorConfig]);

  const {
    clientId,
    connectionStatus,
    connectionError,
    lamps,
    temperature,
    logs,
    publishLampCommand,
    publishRawMessage,
    manualReconnect,
    clearLogs,
  } = useSmartHomeMqtt();

  return (
    <div className="min-h-screen bg-[#EDE0D0] text-[#3E2723]">
      {/* Top Bar */}
      <header className="border-b border-[#C8AD90] bg-[#F5EBDD]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <h1 className="font-display truncate text-lg font-bold tracking-tight text-[#3E2723] sm:text-xl">
            Panel Kontrol Smart Home
          </h1>

          <button
            type="button"
            onClick={() => setIsSimulatorOpen(true)}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[#B69574] bg-[#E7D4BE] px-3.5 py-2 text-xs font-semibold text-[#4A2C1D] transition-colors duration-150 hover:bg-[#DEC5A8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C4A27]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#7C3A1D]" aria-hidden="true" />
            Simulator Perangkat
          </button>
        </div>
      </header>

      {/* Main Single-Column Control Panel */}
      <main className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="space-y-4 sm:space-y-5">
          {/* 1. Banner Status Koneksi */}
          <ConnectionBanner
            status={connectionStatus}
            errorMessage={connectionError}
            onReconnect={manualReconnect}
          />

          {/* 2. Kartu Utama: Monitoring Suhu Ruangan & Grafik */}
          <TemperatureCard temperature={temperature} />

          {/* 3. Kartu Kontrol: Lampu 1 */}
          <LampControlCard
            name="Lampu 1"
            topic={MQTT_TOPICS.lampu1}
            lamp={lamps.lampu1}
            connectionStatus={connectionStatus}
            onCommand={(cmd) => publishLampCommand('lampu1', cmd)}
          />

          {/* 4. Kartu Kontrol: Lampu 2 */}
          <LampControlCard
            name="Lampu 2"
            topic={MQTT_TOPICS.lampu2}
            lamp={lamps.lampu2}
            connectionStatus={connectionStatus}
            onCommand={(cmd) => publishLampCommand('lampu2', cmd)}
          />

          {/* 5. Code Generator & Pengaturan Access Point */}
          <CodeGeneratorSection
            config={generatorConfig}
            onChange={setGeneratorConfig}
          />

          {/* 6. Panduan Wiring & Referensi Perakitan */}
          <WiringGuideSection config={generatorConfig} />
        </div>

        {/* Clean Unboxed Metadata Footer */}
        <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-[#C8AD90] pt-4 text-xs text-[#6D4C3D]">
          <div className="flex flex-wrap items-center gap-2">
            <span>{MQTT_BROKER_HOST}</span>
            <span aria-hidden="true">·</span>
            <span>MQTT over WSS</span>
          </div>
          <span className="font-mono">{clientId}</span>
        </footer>
      </main>

      {/* Optional Simulator Drawer */}
      <SimulatorDrawer
        isOpen={isSimulatorOpen}
        onClose={() => setIsSimulatorOpen(false)}
        connectionStatus={connectionStatus}
        logs={logs}
        onPublishRaw={publishRawMessage}
        onClearLogs={clearLogs}
      />
    </div>
  );
}
