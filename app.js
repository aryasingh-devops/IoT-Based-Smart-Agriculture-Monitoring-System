"use strict";

const REFRESH_INTERVAL_MS = 4000;
const MAX_READINGS = 24;
const state = {
  readings: [],
  soil: 42,
  temperature: 24.8,
  humidity: 68,
  light: 760,
  threshold: 35,
  mode: "auto",
  pumpOn: false,
  wateringMinutes: 12,
  toastTimer: null,
};

const elements = {
  temperature: document.querySelector("#temperature-value"),
  humidity: document.querySelector("#humidity-value"),
  soil: document.querySelector("#soil-value"),
  light: document.querySelector("#light-value"),
  lastUpdated: document.querySelector("#last-updated"),
  chart: document.querySelector("#conditions-chart"),
  chartThreshold: document.querySelector("#chart-threshold"),
  legendMoisture: document.querySelector("#legend-moisture"),
  legendTemperature: document.querySelector("#legend-temperature"),
  modePill: document.querySelector("#mode-pill"),
  pumpStatus: document.querySelector("#pump-status"),
  pumpCaption: document.querySelector("#pump-caption"),
  pumpIndicator: document.querySelector("#pump-indicator"),
  pumpIllustration: document.querySelector("#pump-illustration"),
  pumpToggle: document.querySelector("#pump-toggle"),
  autoModeButton: document.querySelector("#auto-mode-button"),
  manualModeButton: document.querySelector("#manual-mode-button"),
  thresholdInput: document.querySelector("#threshold-input"),
  thresholdValue: document.querySelector("#threshold-value"),
  wateringToday: document.querySelector("#watering-today"),
  wateringProgress: document.querySelector("#watering-progress"),
  irrigationNote: document.querySelector("#irrigation-note"),
  soilCondition: document.querySelector("#soil-condition"),
  soilConditionCheck: document.querySelector("#soil-condition-check"),
  cropTipTitle: document.querySelector("#crop-tip-title"),
  cropTipDescription: document.querySelector("#crop-tip-description"),
  activityList: document.querySelector("#activity-list"),
  toast: document.querySelector("#toast"),
  exportButton: document.querySelector("#export-button"),
};

function seededReadings() {
  return Array.from({ length: MAX_READINGS }, (_, index) => {
    const progress = index / (MAX_READINGS - 1);
    return {
      soil: clamp(53 - progress * 11 + Math.sin(index * 0.9) * 2.3, 25, 75),
      temperature: clamp(21.3 + progress * 4 + Math.sin(index * 0.68) * 1.1, 15, 38),
      humidity: Math.round(clamp(64 + Math.sin(index * 0.5) * 5, 35, 90)),
      light: Math.round(clamp(450 + progress * 310 + Math.sin(index * 0.8) * 45, 150, 1400)),
      pumpOn: false,
    };
  });
}

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

function jitter(value, amount, minimum, maximum) {
  return clamp(value + (Math.random() - 0.5) * amount, minimum, maximum);
}

function addReading() {
  state.temperature = jitter(state.temperature, 0.7, 18, 35);
  state.humidity = Math.round(jitter(state.humidity, 3, 35, 90));
  state.light = Math.round(jitter(state.light, 90, 150, 1400));

  if (state.pumpOn) {
    state.soil = clamp(state.soil + 0.7 + Math.random() * 0.8, 0, 100);
    state.wateringMinutes += REFRESH_INTERVAL_MS / 60000;
  } else {
    state.soil = jitter(state.soil, 1.2, 15, 85);
  }

  const wasPumpOn = state.pumpOn;
  if (state.mode === "auto") {
    if (!state.pumpOn && state.soil < state.threshold) state.pumpOn = true;
    if (state.pumpOn && state.soil >= Math.min(state.threshold + 10, 95)) state.pumpOn = false;
  }

  state.readings.push({
    time: new Date(),
    soil: state.soil,
    temperature: state.temperature,
    humidity: state.humidity,
    light: state.light,
    pumpOn: state.pumpOn,
  });
  renderReadings();
  renderChart();

  if (wasPumpOn !== state.pumpOn) {
    addActivity(
      state.pumpOn ? "Irrigation started automatically" : "Soil moisture target reached",
      state.pumpOn ? "Pump on" : "Pump off",
      "pump",
    );
    showToast(state.pumpOn ? "Irrigation started — soil moisture is below your target." : "Irrigation paused — soil moisture is back in range.");
  }
}

function renderReadings() {
  elements.temperature.textContent = state.temperature.toFixed(1);
  elements.humidity.textContent = String(state.humidity);
  elements.soil.textContent = String(Math.round(state.soil));
  elements.light.textContent = String(state.light);
  elements.legendMoisture.textContent = `${Math.round(state.soil)}%`;
  elements.legendTemperature.textContent = `${state.temperature.toFixed(1)}°C`;
  elements.chartThreshold.textContent = String(state.threshold);
  elements.lastUpdated.textContent = "just now";
  elements.wateringToday.innerHTML = `${Math.floor(state.wateringMinutes)} <small>min</small>`;
  elements.wateringProgress.style.width = `${Math.min(state.wateringMinutes / 30 * 100, 100)}%`;

  const soilIsLow = state.soil < state.threshold;
  elements.soilCondition.textContent = soilIsLow ? "Needs a little water" : "Looking good";
  elements.soilConditionCheck.textContent = soilIsLow ? "!" : "✓";
  elements.soilConditionCheck.classList.toggle("needs-water", soilIsLow);
  elements.cropTipTitle.textContent = soilIsLow ? "Water recommended." : "Looking good!";
  elements.cropTipDescription.textContent = soilIsLow
    ? "Soil moisture is below your irrigation target."
    : "Your growing conditions are right on track for healthy crops.";
  elements.pumpStatus.textContent = state.pumpOn ? "Pump is watering" : "Pump is off";
  elements.pumpCaption.textContent = state.pumpOn
    ? "Moisture is rising toward your target"
    : state.mode === "auto" ? "Your soil is nicely hydrated" : "Manual control is active";
  elements.pumpIndicator.classList.toggle("on", state.pumpOn);
  elements.pumpIndicator.setAttribute("aria-label", state.pumpOn ? "Pump is on" : "Pump is off");
  elements.pumpIllustration.classList.toggle("pump-active", state.pumpOn);
  elements.pumpToggle.setAttribute("aria-pressed", String(state.pumpOn));
  elements.pumpToggle.querySelector("b").textContent = state.pumpOn ? "On" : "Off";
  elements.pumpToggle.disabled = state.mode === "auto";
  elements.modePill.textContent = state.mode.toUpperCase();
  elements.modePill.classList.toggle("manual", state.mode === "manual");
  elements.autoModeButton.classList.toggle("active", state.mode === "auto");
  elements.manualModeButton.classList.toggle("active", state.mode === "manual");
  elements.autoModeButton.setAttribute("aria-pressed", String(state.mode === "auto"));
  elements.manualModeButton.setAttribute("aria-pressed", String(state.mode === "manual"));
  elements.irrigationNote.textContent = state.mode === "auto"
    ? `Pump starts below ${state.threshold}% and stops at ${Math.min(state.threshold + 10, 95)}%.`
    : "Manual mode: use the pump switch to control watering.";
}

function drawChart() {
  const canvas = elements.chart;
  const bounds = canvas.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;

  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(bounds.width * ratio);
  canvas.height = Math.round(bounds.height * ratio);
  const context = canvas.getContext("2d");
  context.setTransform(ratio, 0, 0, ratio, 0, 0);

  const width = bounds.width;
  const height = bounds.height;
  const padding = { top: 10, right: 7, bottom: 8, left: 3 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const readings = state.readings.slice(-MAX_READINGS);

  context.clearRect(0, 0, width, height);
  context.strokeStyle = "#edf1eb";
  context.lineWidth = 1;
  for (let index = 0; index <= 4; index += 1) {
    const y = padding.top + chartHeight * index / 4;
    context.beginPath();
    context.moveTo(padding.left, y);
    context.lineTo(width - padding.right, y);
    context.stroke();
  }

  const x = (index) => padding.left + index / Math.max(readings.length - 1, 1) * chartWidth;
  const y = (value) => padding.top + (100 - clamp(value, 0, 100)) / 100 * chartHeight;

  const thresholdY = y(state.threshold);
  context.save();
  context.setLineDash([4, 4]);
  context.strokeStyle = "#b5d1b0";
  context.beginPath();
  context.moveTo(padding.left, thresholdY);
  context.lineTo(width - padding.right, thresholdY);
  context.stroke();
  context.restore();

  drawSeries(context, readings, (reading) => reading.soil, x, y, "#62a36b", chartHeight, padding);
  drawSeries(
    context,
    readings,
    (reading) => ((reading.temperature - 15) / 25) * 100,
    x,
    y,
    "#dfa27d",
    chartHeight,
    padding,
  );
}

function drawSeries(context, readings, value, x, y, color, chartHeight, padding) {
  if (readings.length < 2) return;
  context.beginPath();
  readings.forEach((reading, index) => {
    const pointX = x(index);
    const pointY = y(value(reading));
    if (index === 0) context.moveTo(pointX, pointY);
    else context.lineTo(pointX, pointY);
  });
  context.strokeStyle = color;
  context.lineWidth = 2;
  context.lineJoin = "round";
  context.lineCap = "round";
  context.stroke();

  const last = readings[readings.length - 1];
  const lastX = x(readings.length - 1);
  const lastY = y(value(last));
  context.beginPath();
  context.arc(lastX, lastY, 3.5, 0, Math.PI * 2);
  context.fillStyle = "#fff";
  context.fill();
  context.lineWidth = 2;
  context.strokeStyle = color;
  context.stroke();

  if (color === "#62a36b") {
    context.beginPath();
    context.moveTo(padding.left, y(value(readings[0])));
    readings.forEach((reading, index) => context.lineTo(x(index), y(value(reading))));
    context.lineTo(x(readings.length - 1), padding.top + chartHeight);
    context.lineTo(padding.left, padding.top + chartHeight);
    context.closePath();
    context.fillStyle = "rgba(98, 163, 107, .08)";
    context.fill();
  }
}

function renderChart() {
  drawChart();
}

function setMode(mode) {
  if (mode === state.mode) return;
  state.mode = mode;
  if (mode === "auto") {
    state.pumpOn = state.soil < state.threshold;
  }
  renderReadings();
  showToast(mode === "auto" ? "Automatic irrigation enabled." : "Manual control enabled.");
  addActivity(mode === "auto" ? "Automatic irrigation enabled" : "Manual irrigation selected", mode.toUpperCase(), "pump");
}

function addActivity(title, value, kind) {
  const row = document.createElement("div");
  row.className = "activity-item";

  const icon = document.createElement("span");
  icon.className = `activity-icon activity-${kind}`;
  icon.textContent = kind === "pump" ? "↗" : "⌁";

  const copy = document.createElement("span");
  copy.className = "activity-copy";
  const heading = document.createElement("strong");
  heading.textContent = title;
  const detail = document.createElement("small");
  detail.textContent = `Greenhouse A · ${new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date())}`;
  copy.append(heading, detail);

  const reading = document.createElement("span");
  reading.className = "activity-value";
  reading.textContent = value;
  row.append(icon, copy, reading);
  elements.activityList.prepend(row);

  while (elements.activityList.children.length > 4) {
    elements.activityList.lastElementChild.remove();
  }
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("visible");
  window.clearTimeout(state.toastTimer);
  state.toastTimer = window.setTimeout(() => elements.toast.classList.remove("visible"), 3000);
}

function exportCsv() {
  const rows = [
    ["timestamp", "temperature_c", "humidity_percent", "soil_moisture_percent", "light_lux", "pump_on"],
    ...state.readings.map((reading) => [
      reading.time.toISOString(),
      reading.temperature.toFixed(1),
      reading.humidity,
      reading.soil.toFixed(1),
      reading.light,
      reading.pumpOn,
    ]),
  ];
  const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `fieldwise-greenhouse-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  showToast("Your sensor history has been exported.");
}

function setThreshold(value) {
  state.threshold = Number(value);
  elements.thresholdValue.textContent = String(state.threshold);
  const min = Number(elements.thresholdInput.min);
  const max = Number(elements.thresholdInput.max);
  const percentage = ((state.threshold - min) / (max - min)) * 100;
  elements.thresholdInput.style.background = `linear-gradient(to right, #78aa75 ${percentage}%, #e8ede7 ${percentage}%)`;
  if (state.mode === "auto" && !state.pumpOn && state.soil < state.threshold) {
    state.pumpOn = true;
    addActivity("Irrigation started automatically", "Pump on", "pump");
  }
  renderReadings();
  renderChart();
}

elements.autoModeButton.addEventListener("click", () => setMode("auto"));
elements.manualModeButton.addEventListener("click", () => setMode("manual"));
elements.pumpToggle.addEventListener("click", () => {
  if (state.mode !== "manual") return;
  state.pumpOn = !state.pumpOn;
  renderReadings();
  addActivity(state.pumpOn ? "Water pump switched on manually" : "Water pump switched off manually", state.pumpOn ? "Pump on" : "Pump off", "pump");
  showToast(state.pumpOn ? "Pump switched on." : "Pump switched off.");
});
elements.thresholdInput.addEventListener("input", (event) => setThreshold(event.target.value));
elements.exportButton.addEventListener("click", exportCsv);
document.querySelector(".notification-button").addEventListener("click", () => {
  showToast("You’re all caught up — no new alerts.");
});
document.querySelector(".more-button").addEventListener("click", () => {
  showToast("Irrigation settings are available below.");
});
document.querySelector(".mobile-menu").addEventListener("click", () => {
  const sidebar = document.querySelector(".sidebar");
  sidebar.classList.toggle("mobile-open");
  document.querySelector(".mobile-menu").setAttribute(
    "aria-expanded",
    String(sidebar.classList.contains("mobile-open")),
  );
});
document.querySelectorAll(".sidebar .nav-link").forEach((link) => {
  link.addEventListener("click", () => {
    document.querySelector(".sidebar").classList.remove("mobile-open");
    document.querySelector(".mobile-menu").setAttribute("aria-expanded", "false");
  });
});
window.addEventListener("resize", drawChart);

state.readings = seededReadings().map((reading, index) => ({
  ...reading,
  time: new Date(Date.now() - (MAX_READINGS - 1 - index) * REFRESH_INTERVAL_MS),
}));
Object.assign(state.readings[state.readings.length - 1], {
  soil: state.soil,
  temperature: state.temperature,
  humidity: state.humidity,
  light: state.light,
  pumpOn: state.pumpOn,
});
renderReadings();
renderChart();
window.setInterval(addReading, REFRESH_INTERVAL_MS);
