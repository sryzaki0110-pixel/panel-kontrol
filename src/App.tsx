import { useEffect, useState } from 'react';
import { Box, LayoutDashboard, SlidersHorizontal } from 'lucide-react';
import { AcControlCard } from './components/AcControlCard';
import { CodeGeneratorSection } from './components/CodeGeneratorSection';
import { ConnectionBanner } from './components/ConnectionBanner';
import { LampControlCard } from './components/LampControlCard';
import { RoomDigitalTwin } from './components/RoomDigitalTwin';
import { SimulatorDrawer } from './components/SimulatorDrawer';
import { TemperatureCard } from './components/TemperatureCard';
import { WiringGuideSection } from './components/WiringGuideSection';
import {
  MQTT_BROKER_HOST,
  MQTT_TOPICS,
  useSmartHomeMqtt,
} from './hooks/useSmartHomeMqtt';
import type { DeviceKey, LampPower } from './types/smartHome';
import {
  DEFAULT_GENERATOR_CONFIG,
  type CodeGeneratorConfig,
} from './utils/arduinoCodeGenerator';

type AppTab = 'control' | 'twin3d';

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
  const [activeTab, setActiveTab] = useState<AppTab>('control');
  const [isSimulatorOpen, setIsSimulatorOpen] = useState(false);
  const [generatorConfig, setGeneratorConfig] = useState<CodeGeneratorConfig>(
    loadSavedGeneratorConfig
  );

  // Offline preview fallback state used in 3D Twin only when broker is not connected yet
  const [offlinePreview, setOfflinePreview] = useState<
    Record<DeviceKey, LampPower>
  >({
    lampu1: 'OFF',
    lampu2: 'OFF',
    ac: 'OFF',
    komputer: 'OFF',
  });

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
    ac,
    komputer,
    temperature,
    logs,
    publishLampCommand,
    publishAcCommand,
    publishKomputerCommand,
    setAcTargetTemp,
    publishRawMessage,
    manualReconnect,
    clearLogs,
  } = useSmartHomeMqtt();

  const isConnected = connectionStatus === 'connected';

  // Effective states for 3D Twin: optimistic pendingTarget for instant 0ms 3D/voice response, backed by broker status
  const effectiveLampu1 = {
    ...lamps.lampu1,
    status: isConnected
      ? lamps.lampu1.pendingTarget ?? lamps.lampu1.status
      : lamps.lampu1.status ?? offlinePreview.lampu1,
  };
  const effectiveLampu2 = {
    ...lamps.lampu2,
    status: isConnected
      ? lamps.lampu2.pendingTarget ?? lamps.lampu2.status
      : lamps.lampu2.status ?? offlinePreview.lampu2,
  };
  const effectiveAc = {
    ...ac,
    status: isConnected
      ? ac.pendingTarget ?? ac.status
      : ac.status ?? offlinePreview.ac,
  };
  const effectiveKomputer = {
    ...komputer,
    status: isConnected
      ? komputer.pendingTarget ?? komputer.status
      : komputer.status ?? offlinePreview.komputer,
  };

  const handleToggleDeviceFrom3D = (device: DeviceKey, target: LampPower) => {
    if (isConnected) {
      if (device === 'lampu1' || device === 'lampu2') {
        publishLampCommand(device, target);
      } else if (device === 'ac') {
        publishAcCommand(target);
      } else {
        publishKomputerCommand(target);
      }
      return;
    }

    setOfflinePreview((prev) => ({
      ...prev,
      [device]: target,
    }));
  };

  return (
    <div className="min-h-screen bg-[#EDE0D0] text-[#3E2723]">
      {/* Top Bar with Tab Navigation */}
      <header className="border-b border-[#C8AD90] bg-[#F5EBDD]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <h1 className="font-display truncate text-lg font-bold tracking-tight text-[#3E2723] sm:text-xl">
            Panel Smart Home Kamar Nugi
          </h1>

          {/* Separated Tabs: Panel Kontrol vs Digital Twin 3D */}
          <nav
            aria-label="Navigasi tampilan utama"
            className="flex items-center gap-1 rounded-xl border border-[#C8AD90] bg-[#E7D4BE] p-1"
          >
            <button
              type="button"
              onClick={() => setActiveTab('control')}
              aria-current={activeTab === 'control' ? 'page' : undefined}
              className={`inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 ${
                activeTab === 'control'
                  ? 'bg-[#8C4A27] text-[#FAF3E8]'
                  : 'text-[#4A2C1D] hover:bg-[#DEC5A8]'
              }`}
            >
              <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
              Panel Kontrol
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('twin3d')}
              aria-current={activeTab === 'twin3d' ? 'page' : undefined}
              className={`inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 ${
                activeTab === 'twin3d'
                  ? 'bg-[#8C4A27] text-[#FAF3E8]'
                  : 'text-[#4A2C1D] hover:bg-[#DEC5A8]'
              }`}
            >
              <Box className="h-3.5 w-3.5" aria-hidden="true" />
              Panel Smart Home Kamar Nugi
            </button>
          </nav>

          <button
            type="button"
            onClick={() => setIsSimulatorOpen(true)}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[#B69574] bg-[#E7D4BE] px-3.5 py-2 text-xs font-semibold text-[#4A2C1D] transition-colors duration-150 hover:bg-[#DEC5A8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C4A27]"
          >
            <SlidersHorizontal
              className="h-3.5 w-3.5 text-[#7C3A1D]"
              aria-hidden="true"
            />
            Simulator Perangkat
          </button>
        </div>
      </header>

      {/* Tab 1: Panel Kontrol & Konfigurasi */}
      {activeTab === 'control' ? (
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

            {/* 3. Kartu Kontrol: Lampu 1 (Lampu Ruangan) */}
            <LampControlCard
              name="Lampu 1 (Lampu Ruangan)"
              topic={MQTT_TOPICS.lampu1}
              lamp={lamps.lampu1}
              connectionStatus={connectionStatus}
              onCommand={(cmd) => publishLampCommand('lampu1', cmd)}
            />

            {/* 4. Kartu Kontrol: Lampu 2 (Lampu Belajar) */}
            <LampControlCard
              name="Lampu 2 (Lampu Belajar)"
              topic={MQTT_TOPICS.lampu2}
              lamp={lamps.lampu2}
              connectionStatus={connectionStatus}
              onCommand={(cmd) => publishLampCommand('lampu2', cmd)}
            />

            {/* 5. Kartu Kontrol: AC Ruangan */}
            <AcControlCard
              ac={ac}
              connectionStatus={connectionStatus}
              onCommand={publishAcCommand}
              onTargetTempChange={setAcTargetTemp}
            />

            {/* 6. Kartu Kontrol: Komputer Meja (NUGI) */}
            <LampControlCard
              name="Komputer Meja (NUGI)"
              topic={MQTT_TOPICS.komputer}
              lamp={komputer}
              connectionStatus={connectionStatus}
              onCommand={publishKomputerCommand}
              icon="computer"
            />

            {/* 7. Code Generator & Pengaturan Access Point */}
            <CodeGeneratorSection
              config={generatorConfig}
              onChange={setGeneratorConfig}
            />

            {/* 8. Panduan Wiring & Referensi Perakitan */}
            <WiringGuideSection config={generatorConfig} />

            {/* 9. Informasi Pembuat & Dosen Pembimbing */}
            <section
              aria-label="Informasi Pembuat dan Pembimbing"
              className="rounded-2xl border border-[#C8AD90] bg-[#F7EFE4] px-5 py-4 sm:px-6"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <span className="text-xs text-[#6D4C3D]">Dibuat oleh :</span>
                  <p className="font-display mt-0.5 text-sm font-semibold text-[#3E2723]">
                    Muh. Anugrah Nasir (TNU XV)
                  </p>
                </div>
                <div>
                  <span className="text-xs text-[#6D4C3D]">
                    Dosen Pembimbing :
                  </span>
                  <p className="font-display mt-0.5 text-sm font-semibold text-[#3E2723]">
                    UCOK, S.KOM., M.T.
                  </p>
                </div>
              </div>
            </section>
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
      ) : (
        /* Tab 2: Dedicated 3D Digital Twin Viewport */
        <main className="w-full">
          <RoomDigitalTwin
            lampu1={effectiveLampu1}
            lampu2={effectiveLampu2}
            ac={effectiveAc}
            komputer={effectiveKomputer}
            temperature={temperature}
            connectionStatus={connectionStatus}
            onToggleDevice={handleToggleDeviceFrom3D}
            onSetAcTemp={setAcTargetTemp}
          />
        </main>
      )}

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
