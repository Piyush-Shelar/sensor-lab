const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { SerialPort } = require('serialport');
const { ReadlineParser } = require('@serialport/parser-readline');

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
  }
});

// Load database
const dbPath = path.join(__dirname, '..', 'database.json');
let db = { categories: [] };
try {
  const data = fs.readFileSync(dbPath, 'utf8');
  db = JSON.parse(data);
} catch (err) {
  console.error('Error reading database.json:', err);
}

// Map of all plants for quick lookup
const plantsDb = {};
db.categories.forEach(cat => {
  cat.plants.forEach(plant => {
    plantsDb[plant.id] = plant;
  });
});

let activePlantId = null;

// API Endpoints
app.get('/api/database', (req, res) => {
  res.json(db);
});

app.post('/api/active-plant', (req, res) => {
  const { id } = req.body;
  if (plantsDb[id]) {
    activePlantId = id;
    res.json({ success: true, activePlant: plantsDb[id] });
  } else {
    res.status(404).json({ error: 'Plant not found' });
  }
});

app.get('/api/active-plant', (req, res) => {
  res.json({ activePlantId, plant: activePlantId ? plantsDb[activePlantId] : null });
});


// Math Helpers
function validateRange(value, range) {
  if (!range || !range.min || !range.max) return false;
  return value >= range.min && value <= range.max;
}

function calculateHealth(t, h, co2, plant) {
  if (!plant) return 0;
  let inRangeCount = 0;
  let totalMetrics = 3;

  if (validateRange(t, plant.temp)) inRangeCount++;
  if (validateRange(h, plant.humidity)) inRangeCount++;

  // For CO2, we'll consider it "in range" if it's within +/- 200 of ideal, or just general good range
  // The JSON just says "co2_ppm_ideal": 600
  // Let's say +/- 200 is acceptable
  if (plant.co2_ppm_ideal && Math.abs(co2 - plant.co2_ppm_ideal) <= 200) {
    inRangeCount++;
  }

  return Math.round((inRangeCount / totalMetrics) * 100);
}

// Calculate Dew Point approx
// Td = T - ((100 - RH)/5)
function calculateDewPoint(t, rh) {
  return t - ((100 - rh) / 5);
}

// Calculate VPD (kPa)
// SVP = 0.61078 * exp(17.27 * T / (T + 237.3))
// AVP = SVP * RH / 100
// VPD = SVP - AVP
function calculateVPD(t, rh) {
  const svp = 0.61078 * Math.exp((17.27 * t) / (t + 237.3));
  const avp = svp * (rh / 100);
  const vpd = svp - avp;
  return Math.max(0, parseFloat(vpd.toFixed(2))); // limit to 2 decimal places, non-negative
}

function getSuggestions(t, h, co2, vpd, plant) {
  if (!plant) return null;

  // simplistic matcher based on suggestions dictionary keys
  // For example, "low_humidity", "high_temp", etc.

  let activeTriggers = [];

  if (h < plant.humidity.min) activeTriggers.push("low_humidity");
  if (h > plant.humidity.max) activeTriggers.push("high_humidity");
  if (t < plant.temp.min) activeTriggers.push("low_temp");
  if (t > plant.temp.max) activeTriggers.push("high_temp");

  // the JSON uses "low_air_quality" or "high_co2" or "stale_air"
  if (co2 > (plant.co2_ppm_ideal || 600) + 200) {
    activeTriggers.push("high_co2");
    activeTriggers.push("stale_air");
    activeTriggers.push("low_air_quality");
  }

  // Find the first matching suggestion key
  const suggestions = plant.suggestions || {};
  for (let trigger of activeTriggers) {
    if (suggestions[trigger]) {
      return suggestions[trigger];
    }
  }

  // Default suggestions if present
  if (suggestions["general"]) return suggestions["general"];

  return "All conditions seem optimal.";
}

// Serial Port Setup
const portName = 'COM3';
const port = new SerialPort({
  path: portName,
  baudRate: 9600,
  autoOpen: false, // Don't crash immediately if missing
});

const parser = port.pipe(new ReadlineParser({ delimiter: '\r\n' }));

// For MOCKING when Serial Port fails
let useMock = false;

port.open((err) => {
  if (err) {
    console.log(`Failed to open serial port ${portName}. Using MOCK data.`);
    useMock = true;
    startMockData();
  } else {
    console.log(`--- Monitoring Plant/Environment Data on ${portName} ---`);
  }
});


function processSensorData(data) {
  // If Arduino only gives AQI, let's simulate CO2 based on AQI (e.g., AQI * 10 + 400)
  // Or if it gives co2 use it.
  const co2 = data.co2 || (data.aqi ? data.aqi * 5 + 400 : 400);
  const temp = data.temperature || 24;
  const humidity = data.humidity || 50;

  const dp = calculateDewPoint(temp, humidity);
  const vpd = calculateVPD(temp, humidity);

  let health = 0;
  let suggestion = "No active plant selected.";
  const plant = activePlantId ? plantsDb[activePlantId] : null;

  if (plant) {
    health = calculateHealth(temp, humidity, co2, plant);
    suggestion = getSuggestions(temp, humidity, co2, vpd, plant);
  }

  const payload = {
    temperature: temp,
    humidity: humidity,
    co2: co2,
    dewPoint: parseFloat(dp.toFixed(1)),
    vpd: parseFloat(vpd.toFixed(2)),
    healthIndicator: health, // 0 to 100
    suggestion: suggestion,
    timestamp: Date.now()
  };

  io.emit('sensor_data', payload);
  // Also console log it
  // console.log(`[Sensor Data] T:${payload.temperature}°C H:${payload.humidity}% CO2:${payload.co2}ppm VPD:${payload.vpd}kPa DP:${payload.dewPoint}°C | Health: ${payload.healthIndicator}% | ${payload.suggestion}`);
}

parser.on('data', (rawData) => {
  try {
    // Only try to parse if the string looks like JSON
    if (rawData.startsWith('{') && rawData.endsWith('}')) {
      const data = JSON.parse(rawData);

      const mappedData = {
        temperature: data.t,
        humidity: data.h,
        co2: data.c,
        vpd: data.v,
        dewPoint: data.d
      };

      processSensorData(mappedData);
    }
  } catch (err) {
    // This will now catch the error without crashing the server
    console.log("Skipping noisy serial data...");
  }
});
// Mock generator for testing UI
function startMockData() {
  setInterval(() => {
    // Drift mock data slightly around reasonably standard indoor values
    const t = 22 + (Math.random() * 4 - 2); // 20 - 24
    const h = 50 + (Math.random() * 10 - 5); // 45 - 55
    const co2 = 600 + (Math.random() * 100 - 50); // 550 - 650
    processSensorData({ temperature: parseFloat(t.toFixed(1)), humidity: parseFloat(h.toFixed(1)), co2: Math.round(co2) });
  }, 2000);
}

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  // Send the initial state
  socket.emit('initial_state', { activePlantId });
});

const PORT = 3000;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});