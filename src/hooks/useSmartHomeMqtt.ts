import { useCallback, useEffect, useRef, useState } from 'react';
import mqtt, { type MqttClient } from 'mqtt';
import type {
  AcState,
  ConnectionStatus,
  DeviceKey,
  LampKey,
  LampPower,
  LampState,
  MqttLogEntry,
  TemperatureState,
} from '../types/smartHome';

export const MQTT_BROKER_URL = 'wss://broker.hivemq.com:8884/mqtt';
export const MQTT_BROKER_HOST = 'broker.hivemq.com';

export const MQTT_TOPICS = {
  lampu1: 'iot_rumah_2026/rumah/lampu1',
  lampu2: 'iot_rumah_2026/rumah/lampu2',
  ac: 'iot_rumah_2026/rumah/ac',
  komputer: 'iot_rumah_2026/rumah/komputer',
  suhu: 'iot_rumah_2026/rumah/suhu',
} as const;

const INITIAL_LAMP_STATE: LampState = {
  status: null,
  isPending: false,
  pendingTarget: null,
  lastUpdated: null,
};

const INITIAL_AC_STATE: AcState = {
  status: null,
  isPending: false,
  pendingTarget: null,
  lastUpdated: null,
  targetTemp: 22,
};

const MAX_LOG_ENTRIES = 25;
const MAX_TEMP_HISTORY = 30;
const NUMERIC_PAYLOAD_REGEX = /^-?\d+(?:\.\d+)?$/;

function createLogId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useSmartHomeMqtt() {
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>('connecting');
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [clientId] = useState<string>(
    () => `smart_home_web_${Math.random().toString(16).slice(2, 10)}`
  );

  const [lamps, setLamps] = useState<Record<LampKey, LampState>>({
    lampu1: { ...INITIAL_LAMP_STATE },
    lampu2: { ...INITIAL_LAMP_STATE },
  });

  const [ac, setAc] = useState<AcState>({ ...INITIAL_AC_STATE });
  const [komputer, setKomputer] = useState<LampState>({ ...INITIAL_LAMP_STATE });

  const [temperature, setTemperature] = useState<TemperatureState>({
    value: null,
    lastUpdated: null,
    invalidPayload: null,
    history: [],
  });

  const [logs, setLogs] = useState<MqttLogEntry[]>([]);

  const clientRef = useRef<MqttClient | null>(null);
  const pendingTimeoutsRef = useRef<Record<DeviceKey, number | null>>({
    lampu1: null,
    lampu2: null,
    ac: null,
    komputer: null,
  });

  const appendLog = useCallback((entry: Omit<MqttLogEntry, 'id'>) => {
    setLogs((prev) =>
      [{ ...entry, id: createLogId() }, ...prev].slice(0, MAX_LOG_ENTRIES)
    );
  }, []);

  const clearDeviceTimeout = useCallback((deviceKey: DeviceKey) => {
    const existing = pendingTimeoutsRef.current[deviceKey];
    if (existing !== null) {
      window.clearTimeout(existing);
      pendingTimeoutsRef.current[deviceKey] = null;
    }
  }, []);

  useEffect(() => {
    let isUnmounted = false;

    const client = mqtt.connect(MQTT_BROKER_URL, {
      clientId,
      clean: true,
      reconnectPeriod: 3000,
      connectTimeout: 8000,
      keepalive: 30,
      protocolVersion: 4,
    });

    clientRef.current = client;

    client.on('connect', () => {
      if (isUnmounted) return;
      setConnectionStatus('connected');
      setConnectionError(null);

      client.subscribe(
        {
          [MQTT_TOPICS.lampu1]: { qos: 1 },
          [MQTT_TOPICS.lampu2]: { qos: 1 },
          [MQTT_TOPICS.ac]: { qos: 1 },
          [MQTT_TOPICS.komputer]: { qos: 1 },
          [MQTT_TOPICS.suhu]: { qos: 0 },
        },
        (err) => {
          if (err && !isUnmounted) {
            setConnectionError('Gagal berlangganan topik MQTT.');
          }
        }
      );
    });

    client.on('reconnect', () => {
      if (isUnmounted) return;
      setConnectionStatus('connecting');
    });

    client.on('offline', () => {
      if (isUnmounted) return;
      setConnectionStatus('disconnected');
      setConnectionError(
        'Koneksi ke broker terputus. Mencoba menghubungkan ulang...'
      );
    });

    client.on('close', () => {
      if (isUnmounted) return;
      setConnectionStatus((prev) =>
        prev === 'connected' ? 'disconnected' : prev
      );
    });

    client.on('error', (err) => {
      if (isUnmounted) return;
      setConnectionStatus('disconnected');
      setConnectionError(
        err?.message || 'Terjadi gangguan koneksi ke broker MQTT.'
      );
    });

    client.on('message', (topic, payloadBuffer, packet) => {
      if (isUnmounted) return;
      const rawPayload = payloadBuffer.toString();
      const trimmedPayload = rawPayload.trim();
      const now = new Date();

      appendLog({
        direction: 'in',
        topic,
        payload: trimmedPayload || '(kosong)',
        timestamp: now,
        retained: Boolean(packet?.retain),
      });

      if (topic === MQTT_TOPICS.lampu1 || topic === MQTT_TOPICS.lampu2) {
        const lampKey: LampKey =
          topic === MQTT_TOPICS.lampu1 ? 'lampu1' : 'lampu2';
        const normalized = trimmedPayload.toUpperCase();

        if (normalized === 'ON' || normalized === 'OFF') {
          clearDeviceTimeout(lampKey);
          setLamps((prev) => ({
            ...prev,
            [lampKey]: {
              status: normalized,
              isPending: false,
              pendingTarget: null,
              lastUpdated: now,
            },
          }));
        }
        return;
      }

      if (topic === MQTT_TOPICS.ac) {
        const normalized = trimmedPayload.toUpperCase();
        if (normalized === 'ON' || normalized === 'OFF') {
          clearDeviceTimeout('ac');
          setAc((prev) => ({
            ...prev,
            status: normalized,
            isPending: false,
            pendingTarget: null,
            lastUpdated: now,
          }));
        }
        return;
      }

      if (topic === MQTT_TOPICS.komputer) {
        const normalized = trimmedPayload.toUpperCase();
        if (normalized === 'ON' || normalized === 'OFF') {
          clearDeviceTimeout('komputer');
          setKomputer({
            status: normalized,
            isPending: false,
            pendingTarget: null,
            lastUpdated: now,
          });
        }
        return;
      }

      if (topic === MQTT_TOPICS.suhu) {
        if (NUMERIC_PAYLOAD_REGEX.test(trimmedPayload)) {
          const parsed = Number.parseFloat(trimmedPayload);
          if (Number.isFinite(parsed)) {
            setTemperature((prev) => ({
              value: parsed,
              lastUpdated: now,
              invalidPayload: null,
              history: [...prev.history, { value: parsed, timestamp: now }].slice(
                -MAX_TEMP_HISTORY
              ),
            }));
            return;
          }
        }

        // NFR-03: Preserve last valid temperature value on malformed payload
        setTemperature((prev) => ({
          ...prev,
          invalidPayload: trimmedPayload || '(kosong)',
        }));
      }
    });

    return () => {
      isUnmounted = true;
      clearDeviceTimeout('lampu1');
      clearDeviceTimeout('lampu2');
      clearDeviceTimeout('ac');
      clearDeviceTimeout('komputer');
      client.end(true);
      clientRef.current = null;
    };
  }, [appendLog, clearDeviceTimeout, clientId]);

  const publishLampCommand = useCallback(
    (lampKey: LampKey, command: LampPower) => {
      const client = clientRef.current;
      if (!client || !client.connected) {
        setConnectionError('Perintah tidak dapat dikirim saat broker terputus.');
        return;
      }

      const topic = MQTT_TOPICS[lampKey];
      clearDeviceTimeout(lampKey);

      setLamps((prev) => ({
        ...prev,
        [lampKey]: {
          ...prev[lampKey],
          isPending: true,
          pendingTarget: command,
        },
      }));

      pendingTimeoutsRef.current[lampKey] = window.setTimeout(() => {
        setLamps((prev) => ({
          ...prev,
          [lampKey]: {
            ...prev[lampKey],
            isPending: false,
            pendingTarget: null,
          },
        }));
        pendingTimeoutsRef.current[lampKey] = null;
      }, 5000);

      client.publish(topic, command, { qos: 1, retain: true }, (err) => {
        if (err) {
          clearDeviceTimeout(lampKey);
          setLamps((prev) => ({
            ...prev,
            [lampKey]: {
              ...prev[lampKey],
              isPending: false,
              pendingTarget: null,
            },
          }));
          setConnectionError(`Gagal mengirim perintah ke ${topic}.`);
          return;
        }

        appendLog({
          direction: 'out',
          topic,
          payload: command,
          timestamp: new Date(),
          retained: true,
        });
      });
    },
    [appendLog, clearDeviceTimeout]
  );

  const publishAcCommand = useCallback(
    (command: LampPower) => {
      const client = clientRef.current;
      if (!client || !client.connected) {
        setConnectionError('Perintah AC tidak dapat dikirim saat broker terputus.');
        return;
      }

      const topic = MQTT_TOPICS.ac;
      clearDeviceTimeout('ac');

      setAc((prev) => ({
        ...prev,
        isPending: true,
        pendingTarget: command,
      }));

      pendingTimeoutsRef.current.ac = window.setTimeout(() => {
        setAc((prev) => ({
          ...prev,
          isPending: false,
          pendingTarget: null,
        }));
        pendingTimeoutsRef.current.ac = null;
      }, 5000);

      client.publish(topic, command, { qos: 1, retain: true }, (err) => {
        if (err) {
          clearDeviceTimeout('ac');
          setAc((prev) => ({
            ...prev,
            isPending: false,
            pendingTarget: null,
          }));
          setConnectionError(`Gagal mengirim perintah ke ${topic}.`);
          return;
        }

        appendLog({
          direction: 'out',
          topic,
          payload: command,
          timestamp: new Date(),
          retained: true,
        });
      });
    },
    [appendLog, clearDeviceTimeout]
  );

  const publishKomputerCommand = useCallback(
    (command: LampPower) => {
      const client = clientRef.current;
      if (!client || !client.connected) {
        setConnectionError(
          'Perintah Komputer tidak dapat dikirim saat broker terputus.'
        );
        return;
      }

      const topic = MQTT_TOPICS.komputer;
      clearDeviceTimeout('komputer');

      setKomputer((prev) => ({
        ...prev,
        isPending: true,
        pendingTarget: command,
      }));

      pendingTimeoutsRef.current.komputer = window.setTimeout(() => {
        setKomputer((prev) => ({
          ...prev,
          isPending: false,
          pendingTarget: null,
        }));
        pendingTimeoutsRef.current.komputer = null;
      }, 5000);

      client.publish(topic, command, { qos: 1, retain: true }, (err) => {
        if (err) {
          clearDeviceTimeout('komputer');
          setKomputer((prev) => ({
            ...prev,
            isPending: false,
            pendingTarget: null,
          }));
          setConnectionError(`Gagal mengirim perintah ke ${topic}.`);
          return;
        }

        appendLog({
          direction: 'out',
          topic,
          payload: command,
          timestamp: new Date(),
          retained: true,
        });
      });
    },
    [appendLog, clearDeviceTimeout]
  );

  const setAcTargetTemp = useCallback((nextTemp: number) => {
    const clamped = Math.min(30, Math.max(16, Math.round(nextTemp)));
    setAc((prev) => ({ ...prev, targetTemp: clamped }));
  }, []);

  const publishRawMessage = useCallback(
    (topic: string, payload: string, options: { qos: 0 | 1; retain: boolean }) => {
      const client = clientRef.current;
      if (!client || !client.connected) {
        setConnectionError('Broker belum terhubung untuk mengirim simulasi.');
        return false;
      }

      client.publish(topic, payload, options, (err) => {
        if (err) {
          setConnectionError(`Gagal mempublikasikan pesan ke ${topic}.`);
          return;
        }

        appendLog({
          direction: 'out',
          topic,
          payload: payload || '(kosong)',
          timestamp: new Date(),
          retained: options.retain,
        });
      });

      return true;
    },
    [appendLog]
  );

  const manualReconnect = useCallback(() => {
    const client = clientRef.current;
    if (!client) return;
    setConnectionStatus('connecting');
    setConnectionError(null);
    client.reconnect();
  }, []);

  const clearLogs = useCallback(() => {
    setLogs([]);
  }, []);

  return {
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
  };
}
