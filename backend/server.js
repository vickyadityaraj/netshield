const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const firewall = require('./firewall');
const telemetry = require('./telemetry');

const app = express();
const PORT = process.env.PORT || 3010;
const HOST = '127.0.0.1'; // Force local-only binding

app.use(express.json());

// Strict CORS: Allow only localhost origins
const allowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3010',
  'http://127.0.0.1:3010'
];

app.use(cors({
  origin: (origin, callback) => {
    // Allow server-to-server or local REST tools (origin is undefined)
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Blocked by CORS - NetShield Secure Policy'));
    }
  }
}));

// Local Security Logs File Path
const LOGS_PATH = path.join(__dirname, 'security_logs.json');

// Memory cache for logs
let securityLogs = [];

// Load logs from file on startup
function loadLogs() {
  try {
    if (fs.existsSync(LOGS_PATH)) {
      const data = fs.readFileSync(LOGS_PATH, 'utf8');
      securityLogs = JSON.parse(data);
    }
  } catch (e) {
    console.error('Error loading security logs:', e);
  }
}

// Save log entry
function logEvent(type, message, severity = 'info') {
  const logEntry = {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    type,
    message,
    severity
  };
  
  securityLogs.unshift(logEntry); // Newest first
  
  // Cap at 500 logs to prevent memory leak
  if (securityLogs.length > 500) {
    securityLogs = securityLogs.slice(0, 500);
  }
  
  try {
    fs.writeFileSync(LOGS_PATH, JSON.stringify(securityLogs, null, 2), 'utf8');
  } catch (e) {
    console.error('Error saving security logs:', e);
  }
}

// -----------------------------------------------------------------------------
// API Routes
// -----------------------------------------------------------------------------

// System Status Endpoint
app.get('/api/status', async (req, res) => {
  try {
    const admin = await firewall.isAdmin();
    const telemetryStatus = telemetry.getTelemetryStatus();
    const thirdPartyFirewall = await firewall.getThirdPartyFirewall();
    
    res.json({
      success: true,
      isAdmin: admin,
      telemetry: telemetryStatus,
      thirdPartyFirewall,
      uptime: process.uptime(),
      platform: process.platform,
      arch: process.arch,
      localTime: new Date().toISOString()
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Active Connections Endpoint
app.get('/api/connections', async (req, res) => {
  try {
    const connections = await firewall.getActiveConnections();
    res.json({ success: true, count: connections.length, connections });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Running Applications Endpoint
app.get('/api/processes', async (req, res) => {
  try {
    const apps = await firewall.getRunningApps();
    res.json({ success: true, count: apps.length, apps });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// NetShield Rules Endpoint
app.get('/api/rules', async (req, res) => {
  try {
    const rules = await firewall.getNetShieldRules();
    res.json({ success: true, count: rules.length, rules });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Block Application
app.post('/api/rules/block', async (req, res) => {
  const { path: appPath, name: appName } = req.body;
  if (!appPath || !appName) {
    return res.status(400).json({ success: false, error: 'Path and Name are required.' });
  }

  try {
    const result = await firewall.blockApplication(appPath, appName);
    logEvent('RULE_ADD', `Blocked application outbound/inbound: ${appName} (${appPath})`, 'warning');
    res.json(result);
  } catch (err) {
    logEvent('RULE_ERROR', `Failed to block application: ${appName}. Error: ${err.message}`, 'error');
    res.status(500).json({ success: false, error: err.message });
  }
});

// Allow Application
app.post('/api/rules/allow', async (req, res) => {
  const { path: appPath, name: appName } = req.body;
  if (!appPath || !appName) {
    return res.status(400).json({ success: false, error: 'Path and Name are required.' });
  }

  try {
    const result = await firewall.allowApplication(appPath, appName);
    logEvent('RULE_ADD', `Allowed application outbound/inbound: ${appName} (${appPath})`, 'success');
    res.json(result);
  } catch (err) {
    logEvent('RULE_ERROR', `Failed to allow application: ${appName}. Error: ${err.message}`, 'error');
    res.status(500).json({ success: false, error: err.message });
  }
});

// Reset Application (Delete Rules)
app.post('/api/rules/reset', async (req, res) => {
  const { path: appPath, name: appName } = req.body;
  if (!appPath) {
    return res.status(400).json({ success: false, error: 'Path is required.' });
  }

  try {
    const result = await firewall.resetApplication(appPath);
    logEvent('RULE_REMOVE', `Reset firewall rules for application: ${appName || appPath}`, 'info');
    res.json(result);
  } catch (err) {
    logEvent('RULE_ERROR', `Failed to reset application rules. Error: ${err.message}`, 'error');
    res.status(500).json({ success: false, error: err.message });
  }
});

// Apply Telemetry Toggles
app.post('/api/telemetry/apply', async (req, res) => {
  const { categories } = req.body;
  if (!categories) {
    return res.status(400).json({ success: false, error: 'Categories config is required.' });
  }

  try {
    const result = await telemetry.applyTelemetryBlocks(categories);
    
    // Create detailed log of what changed
    const activeStats = Object.entries(categories)
      .map(([cat, enabled]) => `${cat}: ${enabled ? 'BLOCKED' : 'UNBLOCKED'}`)
      .join(', ');
      
    logEvent('TELEMETRY_UPDATE', `Telemetry Shield Updated - ${activeStats}`, 'info');
    res.json(result);
  } catch (err) {
    logEvent('TELEMETRY_ERROR', `Failed to update Telemetry Shield. Error: ${err.message}`, 'error');
    res.status(500).json({ success: false, error: err.message });
  }
});

// Custom Rules: Add Rule
app.post('/api/custom-rules', async (req, res) => {
  const { name, direction, protocol, remoteIp, remotePort, action } = req.body;
  if (!name || !direction || !action) {
    return res.status(400).json({ success: false, error: 'Name, Direction, and Action are required.' });
  }

  try {
    const result = await firewall.addCustomRule({ name, direction, protocol, remoteIp, remotePort, action });
    
    // Save to config
    const config = telemetry.loadConfig();
    const newRule = { id: result.id, name, direction, protocol, remoteIp, remotePort, action };
    config.customRules.push(newRule);
    telemetry.saveConfig(config);

    logEvent('CUSTOM_RULE_ADD', `Custom rule created: ${name} (${action.toUpperCase()} ${direction} - ${protocol})`, 'info');
    res.json(result);
  } catch (err) {
    logEvent('CUSTOM_RULE_ERROR', `Failed to create custom rule: ${name}. Error: ${err.message}`, 'error');
    res.status(500).json({ success: false, error: err.message });
  }
});

// Custom Rules: Delete Rule
app.delete('/api/custom-rules/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const config = telemetry.loadConfig();
    const rule = config.customRules.find(r => r.id === id);
    
    if (!rule) {
      return res.status(404).json({ success: false, error: 'Custom rule not found.' });
    }

    await firewall.removeCustomRule(id);
    
    // Remove from config
    config.customRules = config.customRules.filter(r => r.id !== id);
    telemetry.saveConfig(config);

    logEvent('CUSTOM_RULE_REMOVE', `Custom rule deleted: ${rule.name}`, 'info');
    res.json({ success: true });
  } catch (err) {
    logEvent('CUSTOM_RULE_ERROR', `Failed to delete custom rule. Error: ${err.message}`, 'error');
    res.status(500).json({ success: false, error: err.message });
  }
});

// Get Custom Rules list
app.get('/api/custom-rules', (req, res) => {
  try {
    const config = telemetry.loadConfig();
    res.json({ success: true, count: config.customRules.length, rules: config.customRules });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Get Security Logs
app.get('/api/logs', (req, res) => {
  res.json({ success: true, count: securityLogs.length, logs: securityLogs });
});

// Clear Security Logs
app.post('/api/logs/clear', (req, res) => {
  securityLogs = [];
  try {
    fs.writeFileSync(LOGS_PATH, JSON.stringify(securityLogs, null, 2), 'utf8');
    logEvent('LOGS_CLEARED', 'Security logs cleared by user', 'info');
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// -----------------------------------------------------------------------------
// Serve Frontend Static Files (Production)
// -----------------------------------------------------------------------------
const frontendDistPath = path.join(__dirname, '..', 'frontend', 'dist');

if (fs.existsSync(frontendDistPath)) {
  app.use(express.static(frontendDistPath));
  app.get('*', (req, res) => {
    res.sendFile(path.join(frontendDistPath, 'index.html'));
  });
  console.log(`[NetShield] Serving production frontend from: ${frontendDistPath}`);
} else {
  app.get('/', (req, res) => {
    res.send('NetShield Backend API is running! Frontend build not found. Run "npm run build:frontend" to compile.');
  });
  console.log('[NetShield] Frontend production build not found. Operating in API-only/Development mode.');
}

// Startup
app.listen(PORT, HOST, () => {
  loadLogs();
  logEvent('SYSTEM_START', 'NetShield Secure Core service initialized successfully.', 'success');
  console.log(`===================================================`);
  console.log(`   NetShield Core Service Running Locally          `);
  console.log(`   Address: http://${HOST}:${PORT}                 `);
  console.log(`   Strict Security: Bound to localhost only        `);
  console.log(`===================================================`);
});
