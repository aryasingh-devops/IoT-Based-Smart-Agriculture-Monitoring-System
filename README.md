# 🌽 Smart Agriculture Monitoring System

---

## 📖 Overview

Fieldwise is a responsive browser dashboard and ESP32 firmware example for monitoring a greenhouse. The dashboard displays temperature, humidity, soil moisture, and light; demonstrates automatic and manual irrigation controls; plots a rolling history; and exports readings as CSV.

**The browser dashboard starts in demo mode.** It generates realistic, changing sample readings locally and does not connect to a physical ESP32 or MQTT broker. The firmware sketch is a separate starting point for the hardware path described below.

---

## 📸 Output Screenshots

![alt text](<Screenshot 2026-12-18 000736.png>)
![alt text](<Screenshot 2026-12-18 000745.png>)

---

## 🎥 Demo Video

https://youtu.be/IojP6xQxEOg?si=jxrHDZi1rPGCrWgn

---

## 🎯 Problem Statement

Farmers and greenhouse operators need timely information about changing growing conditions and a reliable way to avoid watering too early or too long. Disconnected sensors and manual checks make it harder to respond consistently, conserve water, and understand historical trends.

This project demonstrates a field-to-cloud monitoring pattern: acquire sensor values at an ESP32, publish telemetry over MQTT, apply a moisture-based irrigation rule, and present conditions in a dashboard.

---

## 💼 Industry Relevance

Precision agriculture combines connected sensors, automation, and analytics to help farms make better-informed decisions about water and crop conditions. Similar concepts are used in greenhouse automation and commercial precision-agriculture platforms. The market projections and potential savings sometimes quoted for smart agriculture vary by region, crop, and study; this demo does not independently validate those estimates or claim measured savings.

---

## ⚙️ Tech Stack

- **Dashboard:** HTML, CSS, and vanilla JavaScript; no build step or runtime package dependencies.
- **Hardware example:** ESP32 using the Arduino framework.
- **Sensors:** DHT22 temperature/humidity sensor, analog capacitive soil-moisture sensor, and an LDR voltage divider.
- **Messaging:** MQTT using PubSubClient, with configurable broker and topic constants.
- **Actuation:** Relay output with an example active-low configuration and soil-moisture hysteresis.
- **Export:** Browser-generated CSV containing the dashboard’s current in-memory readings.

---

## 📄 Dataset

There is no downloaded or bundled training dataset. In demo mode, the browser seeds a short synthetic history and generates new bounded readings every four seconds. The chart shows the most recent 24 samples, while the CSV export includes all readings collected since the page was opened: ISO timestamps, temperature (°C), humidity (%), soil moisture (%), light (lux), and pump state.

The firmware publishes actual sensor readings when compiled and connected to compatible hardware. Soil percentage depends on the dry and wet raw calibration values in the sketch and should be calibrated for the particular sensor and soil.

---

## 🏛️ Architecture

```text
DHT22 + soil-moisture sensor + LDR
                 │
                 ▼
          ESP32 ADC / GPIO
                 │ Wi-Fi
                 ▼
       MQTT broker (TCP/TLS)
          │              ▲
          │ telemetry    │ commands/status
          ▼              │
     Dashboard / rules ──┘
          │
          ▼
       Relay → pump
```

In the supplied browser-only demo, the sensor and MQTT portions are simulated in `app.js`; the interface is not yet wired to a live broker. The firmware sketch publishes JSON on `farm/node1/data`, publishes pump status on `farm/node1/status`, and accepts `AUTO`, `MANUAL_ON`, or `MANUAL_OFF` on `farm/node1/command`. Adapt the node-specific topics consistently when deploying multiple devices.

### Example wiring

| Component | ESP32 connection |
| --- | --- |
| DHT22 data | GPIO 4; use the sensor/module's recommended pull-up |
| Soil-moisture analog output | GPIO 34 |
| LDR voltage-divider output | GPIO 35 |
| Relay input | GPIO 25 |
| Grounds | Common ground for low-voltage components |

Use a **capacitive** soil sensor for longer-term soil exposure. Check each sensor's supply and output voltage against the ESP32's 3.3 V GPIO limits. A bare LDR needs a voltage divider. Use a properly rated relay/driver, a separate suitable supply for the pump, and electrical isolation; never power a pump from an ESP32 GPIO. Confirm relay polarity with the specific module before connecting a load.

---

## 👩‍💻 Installation

### Run the dashboard

Requirements: Python 3 or another static-file HTTP server, and a modern browser.

1. Open a terminal in this project folder.
2. Start a local server:

   ```powershell
   python -m http.server 4173 --bind 127.0.0.1
   ```

3. Visit [http://127.0.0.1:4173](http://127.0.0.1:4173).
4. Stop the server with `Ctrl+C`.

The dashboard has no `npm install` step. A network connection is only needed to load the optional Google Fonts; the system font fallback keeps the interface usable offline.

### Prepare the ESP32 example

1. Install Arduino IDE and the ESP32 board support package.
2. Install the **PubSubClient** library and **DHT sensor library by Adafruit** (including its required Adafruit Unified Sensor dependency).
3. Open `firmware/esp32_smart_agriculture/esp32_smart_agriculture.ino`.
4. Set the Wi-Fi and MQTT broker values, choose the correct board and port, then compile and upload.
5. Calibrate `SOIL_DRY_RAW` and `SOIL_WET_RAW` using the sensor in dry and watered soil.
6. Test the relay with no pump connected first. Verify whether the relay is active-low or active-high and update `setPump()` and the safe startup level accordingly.

The sketch's default broker is a public, unencrypted demonstration endpoint. Do not send credentials or rely on it for private or production control. Use a broker you control, authentication, TLS, per-device credentials, and appropriately restricted topics before deployment.

---

## 🧩 Usage

- View the four live demo readings and growing-conditions chart.
- Choose **Day** or **Week** to change the chart labels.
- Set the soil-moisture trigger with the irrigation threshold slider.
- In **Auto**, the simulated pump starts below the selected moisture threshold and stops after moisture rises 10 percentage points above it.
- In **Manual**, use the pump switch to turn the simulated pump on or off.
- Select **Export data** to download the readings collected during this browser session.

Dashboard controls only affect the local simulator. They do not send commands to the firmware. The firmware's MQTT command topic and payloads are documented under Architecture; connecting a production dashboard requires a broker/WebSocket integration and appropriate authorization.

---

## 🚀 Results

The browser demo provides an at-a-glance, responsive greenhouse view with synthetic sensor readings that refresh every four seconds, a rolling chart, automatic/manual irrigation simulation, activity updates, and CSV export. These are demonstrations of application behavior, not calibrated field measurements or evidence of water savings.

No Flutter/Dart toolchain or project files were present in the supplied folder, so the browser deliverable uses plain web technologies rather than a Flutter application.

---

## 🎓 Learning Outcomes

- Trace a sensor-to-MQTT-to-dashboard IoT data path.
- Understand ESP32 analog sensor inputs, GPIO relay control, and safe output defaults.
- Apply threshold-based irrigation with hysteresis to reduce rapid relay switching.
- Visualize recent telemetry and export a time series for further analysis.
- Identify calibration, broker security, electrical isolation, and field-enclosure considerations before deployment.

---

## 📂 Limitations and Next Steps

- Add an authenticated MQTT-over-WebSocket bridge and connect the dashboard to real telemetry and commands.
- Persist readings to a time-series database for long-term trends and reliable exports.
- Calibrate sensor values against reference instruments and validate thresholds for the crop.
- Add device identity, command authorization, connection diagnostics, and an alerting strategy.
- Use a weatherproof enclosure and appropriately rated solar/battery hardware for field deployment.
