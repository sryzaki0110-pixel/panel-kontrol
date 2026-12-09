export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected';

export type LampPower = 'ON' | 'OFF';

export type LampKey = 'lampu1' | 'lampu2';

export type DeviceKey = LampKey | 'ac' | 'komputer';

export interface LampState {
  status: LampPower | null;
  isPending: boolean;
  pendingTarget: LampPower | null;
  lastUpdated: Date | null;
}

export interface AcState {
  status: LampPower | null;
  isPending: boolean;
  pendingTarget: LampPower | null;
  lastUpdated: Date | null;
  targetTemp: number;
}

export interface TemperaturePoint {
  value: number;
  timestamp: Date;
}

export interface TemperatureState {
  value: number | null;
  lastUpdated: Date | null;
  invalidPayload: string | null;
  history: TemperaturePoint[];
}

export interface MqttLogEntry {
  id: string;
  direction: 'in' | 'out';
  topic: string;
  payload: string;
  timestamp: Date;
  retained?: boolean;
}
