import { MQTT_BROKER_HOST, MQTT_TOPICS } from '../hooks/useSmartHomeMqtt';

export type BoardType = 'esp32' | 'esp8266';
export type AccessPointMode = 'sta' | 'ap_sta';
export type SensorSource = 'dht11' | 'dht22' | 'simulation';

export interface CodeGeneratorConfig {
  board: BoardType;
  apMode: AccessPointMode;
  apSsid: string;
  apPassword: string;
  upstreamSsid: string;
  upstreamPassword: string;
  sensorSource: SensorSource;
  pinLampu1: number;
  pinLampu2: number;
  pinSensor: number;
}

export const DEFAULT_GENERATOR_CONFIG: CodeGeneratorConfig = {
  board: 'esp32',
  apMode: 'sta',
  apSsid: 'kelas charlie',
  apPassword: '12345678',
  upstreamSsid: 'WiFi_Utama',
  upstreamPassword: 'password_wifi',
  sensorSource: 'dht11',
  pinLampu1: 2,
  pinLampu2: 4,
  pinSensor: 5,
};

function escapeCppString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export function generateArduinoCode(config: CodeGeneratorConfig): string {
  const isEsp32 = config.board === 'esp32';
  const wifiHeader = isEsp32 ? '#include <WiFi.h>' : '#include <ESP8266WiFi.h>';
  const useDht = config.sensorSource === 'dht11' || config.sensorSource === 'dht22';
  const dhtType = config.sensorSource === 'dht22' ? 'DHT22' : 'DHT11';

  const safeApSsid = escapeCppString(config.apSsid.trim() || 'kelas charlie');
  const safeApPass = escapeCppString(config.apPassword);
  const safeUpstreamSsid = escapeCppString(config.upstreamSsid.trim() || 'WiFi_Utama');
  const safeUpstreamPass = escapeCppString(config.upstreamPassword);

  const wifiConfigLines =
    config.apMode === 'sta'
      ? `// Kredensial Access Point (Hotspot / Router)
const char* AP_SSID = "${safeApSsid}";
const char* AP_PASS = "${safeApPass}";`
      : `// Kredensial Access Point lokal yang dipancarkan perangkat
const char* AP_SSID = "${safeApSsid}";
const char* AP_PASS = "${safeApPass}";

// Kredensial WiFi upstream dengan akses internet ke broker MQTT
const char* WIFI_SSID = "${safeUpstreamSsid}";
const char* WIFI_PASS = "${safeUpstreamPass}";`;

  const wifiSetupBlock =
    config.apMode === 'sta'
      ? `void setupWiFi() {
  delay(10);
  Serial.print("Menghubungkan ke Access Point: ");
  Serial.println(AP_SSID);

  WiFi.mode(WIFI_STA);
  WiFi.begin(AP_SSID, AP_PASS);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println();
  Serial.print("Terhubung! IP Perangkat: ");
  Serial.println(WiFi.localIP());
}`
      : `void setupWiFi() {
  delay(10);
  WiFi.mode(WIFI_AP_STA);

  // Aktifkan Access Point lokal
  bool apReady = WiFi.softAP(AP_SSID, AP_PASS);
  Serial.print("Access Point [");
  Serial.print(AP_SSID);
  Serial.println(apReady ? "] aktif" : "] gagal dibuat");
  Serial.print("IP Access Point: ");
  Serial.println(WiFi.softAPIP());

  // Hubungkan ke WiFi upstream untuk akses broker publik
  Serial.print("Menghubungkan ke WiFi upstream: ");
  Serial.println(WIFI_SSID);
  WiFi.begin(WIFI_SSID, WIFI_PASS);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println();
  Serial.print("WiFi upstream terhubung! IP: ");
  Serial.println(WiFi.localIP());
}`;

  const sensorInclude = useDht ? '\n#include <DHT.h>' : '';
  const sensorDefs = useDht
    ? `#define PIN_SENSOR ${config.pinSensor}
#define DHT_TYPE ${dhtType}
DHT dht(PIN_SENSOR, DHT_TYPE);`
    : `// Mode simulasi sensor suhu (tanpa sensor DHT fisik)`;

  const sensorInit = useDht ? '  dht.begin();\n' : '';

  const sensorReadCode = useDht
    ? `  float suhu = dht.readTemperature();
  if (isnan(suhu)) {
    Serial.println("Gagal membaca sensor DHT!");
    return;
  }`
    : `  // Simulasi variasi suhu ruangan 26.0 - 30.0 C
  float suhu = 27.5 + (random(-15, 26) / 10.0);`;

  return `${wifiHeader}
#include <PubSubClient.h>${sensorInclude}

${wifiConfigLines}

// Konfigurasi Broker MQTT (sinkron dengan Dashboard Smart Home)
const char* MQTT_BROKER = "${MQTT_BROKER_HOST}";
const int MQTT_PORT = 1883;

const char* TOPIC_LAMPU1 = "${MQTT_TOPICS.lampu1}";
const char* TOPIC_LAMPU2 = "${MQTT_TOPICS.lampu2}";
const char* TOPIC_SUHU   = "${MQTT_TOPICS.suhu}";

// Mapping Pin Perangkat
const int PIN_LAMPU1 = ${config.pinLampu1};
const int PIN_LAMPU2 = ${config.pinLampu2};
${sensorDefs}

WiFiClient espClient;
PubSubClient mqttClient(espClient);

unsigned long lastTempPublish = 0;
unsigned long lastReconnectAttempt = 0;
const unsigned long TEMP_INTERVAL_MS = 3000;

${wifiSetupBlock}

void mqttCallback(char* topic, byte* payload, unsigned int length) {
  String message;
  for (unsigned int i = 0; i < length; i++) {
    message += (char)payload[i];
  }
  message.trim();
  message.toUpperCase();

  Serial.print("Pesan masuk [");
  Serial.print(topic);
  Serial.print("]: ");
  Serial.println(message);

  if (String(topic) == TOPIC_LAMPU1) {
    if (message == "ON") {
      digitalWrite(PIN_LAMPU1, HIGH);
    } else if (message == "OFF") {
      digitalWrite(PIN_LAMPU1, LOW);
    }
  } else if (String(topic) == TOPIC_LAMPU2) {
    if (message == "ON") {
      digitalWrite(PIN_LAMPU2, HIGH);
    } else if (message == "OFF") {
      digitalWrite(PIN_LAMPU2, LOW);
    }
  }
}

bool reconnectMqtt() {
  String clientId = "${isEsp32 ? 'ESP32' : 'ESP8266'}_SmartHome_";
  clientId += String((uint32_t)${isEsp32 ? 'ESP.getEfuseMac()' : 'ESP.getChipId()'}, HEX);

  if (mqttClient.connect(clientId.c_str())) {
    Serial.println("Terhubung ke broker MQTT!");
    mqttClient.subscribe(TOPIC_LAMPU1, 1);
    mqttClient.subscribe(TOPIC_LAMPU2, 1);
    return true;
  }

  Serial.print("Gagal terhubung ke MQTT, rc=");
  Serial.println(mqttClient.state());
  return false;
}

void publishTemperature() {
${sensorReadCode}

  char payload[16];
  dtostrf(suhu, 4, 1, payload);
  mqttClient.publish(TOPIC_SUHU, payload, true);

  Serial.print("Suhu dikirim ke ");
  Serial.print(TOPIC_SUHU);
  Serial.print(": ");
  Serial.println(payload);
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_LAMPU1, OUTPUT);
  pinMode(PIN_LAMPU2, OUTPUT);
  digitalWrite(PIN_LAMPU1, LOW);
  digitalWrite(PIN_LAMPU2, LOW);
${sensorInit}
  setupWiFi();
  mqttClient.setServer(MQTT_BROKER, MQTT_PORT);
  mqttClient.setCallback(mqttCallback);
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    setupWiFi();
  }

  if (!mqttClient.connected()) {
    unsigned long now = millis();
    if (now - lastReconnectAttempt >= 3000) {
      lastReconnectAttempt = now;
      if (reconnectMqtt()) {
        lastReconnectAttempt = 0;
      }
    }
  } else {
    mqttClient.loop();

    unsigned long now = millis();
    if (now - lastTempPublish >= TEMP_INTERVAL_MS) {
      lastTempPublish = now;
      publishTemperature();
    }
  }
}
`;
}
