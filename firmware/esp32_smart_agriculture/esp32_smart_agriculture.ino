#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>
#include <string.h>

// Configure these values for your own Wi-Fi and MQTT broker before flashing.
const char* WIFI_SSID = "Your_SSID";
const char* WIFI_PASSWORD = "Your_Password";
const char* MQTT_HOST = "broker.hivemq.com";
const uint16_t MQTT_PORT = 1883;
const char* NODE_ID = "farmNode1";
const char* DATA_TOPIC = "farm/node1/data";
const char* STATUS_TOPIC = "farm/node1/status";
const char* COMMAND_TOPIC = "farm/node1/command";

constexpr uint8_t DHT_PIN = 4;
constexpr uint8_t SOIL_PIN = 34;
constexpr uint8_t LIGHT_PIN = 35;
constexpr uint8_t RELAY_PIN = 25;
constexpr uint8_t DHT_TYPE = DHT22;
constexpr uint16_t SOIL_DRY_RAW = 3500;
constexpr uint16_t SOIL_WET_RAW = 1400;
constexpr float DEFAULT_THRESHOLD_PERCENT = 35.0f;
constexpr unsigned long SAMPLE_INTERVAL_MS = 5000;
constexpr unsigned long RECONNECT_INTERVAL_MS = 5000;

DHT dht(DHT_PIN, DHT_TYPE);
WiFiClient wifiClient;
PubSubClient mqttClient(wifiClient);

bool automaticMode = true;
bool pumpOn = false;
float moistureThreshold = DEFAULT_THRESHOLD_PERCENT;
unsigned long lastSampleAt = 0;
unsigned long lastReconnectAt = 0;
unsigned long lastWifiReconnectAt = 0;

void setPump(bool on) {
  pumpOn = on;
  digitalWrite(RELAY_PIN, pumpOn ? LOW : HIGH);  // Active-low relay; adjust for your module.
  mqttClient.publish(STATUS_TOPIC, pumpOn ? "PumpON" : "PumpOFF", true);
}

void onMqttMessage(char* topic, byte* payload, unsigned int length) {
  if (strcmp(topic, COMMAND_TOPIC) != 0 || length == 0 || length > 32) {
    return;
  }

  char command[33] = {};
  memcpy(command, payload, length);

  if (strcmp(command, "AUTO") == 0) {
    automaticMode = true;
  } else if (strcmp(command, "MANUAL_ON") == 0) {
    automaticMode = false;
    setPump(true);
  } else if (strcmp(command, "MANUAL_OFF") == 0) {
    automaticMode = false;
    setPump(false);
  }
}

bool connectToMqtt() {
  const String clientId = String(NODE_ID) + "-" + String((uint32_t)ESP.getEfuseMac(), HEX);
  if (!mqttClient.connect(clientId.c_str())) {
    Serial.printf("MQTT connection failed, state=%d\n", mqttClient.state());
    return false;
  }
  mqttClient.subscribe(COMMAND_TOPIC);
  mqttClient.publish(STATUS_TOPIC, "Online", true);
  return true;
}

void keepConnectionsAlive() {
  if (WiFi.status() != WL_CONNECTED &&
      millis() - lastWifiReconnectAt >= RECONNECT_INTERVAL_MS) {
    lastWifiReconnectAt = millis();
    WiFi.reconnect();
    return;
  }

  if (!mqttClient.connected() && millis() - lastReconnectAt >= RECONNECT_INTERVAL_MS) {
    lastReconnectAt = millis();
    connectToMqtt();
  }
  if (mqttClient.connected()) {
    mqttClient.loop();
  }
}

void publishReading() {
  const float temperature = dht.readTemperature();
  const float humidity = dht.readHumidity();
  if (isnan(temperature) || isnan(humidity)) {
    Serial.println("DHT sensor read failed; skipping invalid sample.");
    return;
  }

  const int soilRaw = analogRead(SOIL_PIN);
  const int soilPercent = constrain(
      map(soilRaw, SOIL_DRY_RAW, SOIL_WET_RAW, 0, 100), 0, 100);
  const int lightRaw = analogRead(LIGHT_PIN);

  if (automaticMode) {
    if (!pumpOn && soilPercent < moistureThreshold) {
      setPump(true);
    } else if (pumpOn && soilPercent >= min(moistureThreshold + 10.0f, 95.0f)) {
      setPump(false);
    }
  }

  char message[192];
  const int length = snprintf(
      message, sizeof(message),
      "{\"temp\":%.1f,\"hum\":%.1f,\"soilRaw\":%d,\"soil\":%d,"
      "\"light\":%d,\"pump\":%s,\"mode\":\"%s\"}",
      temperature, humidity, soilRaw, soilPercent, lightRaw,
      pumpOn ? "true" : "false", automaticMode ? "auto" : "manual");

  if (length <= 0 || length >= static_cast<int>(sizeof(message))) {
    Serial.println("Telemetry JSON exceeded the message buffer.");
    return;
  }

  if (mqttClient.connected() && !mqttClient.publish(DATA_TOPIC, message)) {
    Serial.println("MQTT telemetry publish failed.");
  }
  Serial.println(message);
}

void setup() {
  Serial.begin(115200);
  pinMode(RELAY_PIN, OUTPUT);
  digitalWrite(RELAY_PIN, HIGH);  // Keep the active-low relay off during startup.
  analogReadResolution(12);
  dht.begin();

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  mqttClient.setServer(MQTT_HOST, MQTT_PORT);
  mqttClient.setCallback(onMqttMessage);
  mqttClient.setBufferSize(256);
}

void loop() {
  keepConnectionsAlive();
  const unsigned long now = millis();
  if (now - lastSampleAt >= SAMPLE_INTERVAL_MS) {
    lastSampleAt = now;
    publishReading();
  }
  delay(10);
}
