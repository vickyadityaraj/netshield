const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const firewall = require('./firewall');

const HOSTS_PATH = 'C:\\Windows\\System32\\drivers\\etc\\hosts';
const CONFIG_PATH = path.join(__dirname, 'config.json');
const BLOCKLIST_PATH = path.join(__dirname, 'blocklist.json');

// Default configuration
const DEFAULT_CONFIG = {
  telemetryEnabled: {
    windows_core: false,
    windows_extra: false,
    office_teams: false,
    ad_networks: false
  },
  customRules: []
};

// Helper to load config
function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const data = fs.readFileSync(CONFIG_PATH, 'utf8');
      return JSON.parse(data);
    }
  } catch (e) {
    console.error('Error loading config, using defaults:', e);
  }
  return JSON.parse(JSON.stringify(DEFAULT_CONFIG));
}

// Helper to save config
function saveConfig(config) {
  try {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf8');
  } catch (e) {
    console.error('Error saving config:', e);
  }
}

// Read telemetry blocklist
function loadBlocklist() {
  try {
    if (fs.existsSync(BLOCKLIST_PATH)) {
      return JSON.parse(fs.readFileSync(BLOCKLIST_PATH, 'utf8'));
    }
  } catch (e) {
    console.error('Error loading blocklist:', e);
  }
  return {};
}

// Write the hosts file with telemetry blocks
async function applyTelemetryBlocks(activeCategories) {
  try {
    const blocklist = loadBlocklist();
    const isElevated = await firewall.isAdmin();
    
    // 1. Read existing hosts file
    let hostsContent = '';
    if (fs.existsSync(HOSTS_PATH)) {
      hostsContent = fs.readFileSync(HOSTS_PATH, 'utf8');
    }

    // 2. Strip previous NetShield blocks
    const startMarker = '# --- NetShield Telemetry Block Start ---';
    const endMarker = '# --- NetShield Telemetry Block End ---';
    
    const startIndex = hostsContent.indexOf(startMarker);
    const endIndex = hostsContent.indexOf(endMarker);
    
    let cleanContent = hostsContent;
    if (startIndex !== -1 && endIndex !== -1) {
      cleanContent = hostsContent.substring(0, startIndex).trim() + '\n\n' + hostsContent.substring(endIndex + endMarker.length).trim();
    }
    cleanContent = cleanContent.trim() + '\n\n';

    // 3. Rebuild NetShield blocks based on active categories
    let blockSegment = '';
    let hasBlocks = false;
    
    for (const [category, enabled] of Object.entries(activeCategories)) {
      if (enabled && blocklist[category]) {
        if (!hasBlocks) {
          blockSegment += `${startMarker}\n# Protected by NetShield - Local Privacy Shield\n`;
          hasBlocks = true;
        }
        blockSegment += `\n# --- Category: ${category.toUpperCase()} ---\n`;
        blocklist[category].forEach(domain => {
          blockSegment += `0.0.0.0 ${domain}\n`;
        });
      }
    }

    if (hasBlocks) {
      blockSegment += `\n${endMarker}\n`;
      cleanContent += blockSegment;
    }

    cleanContent = cleanContent.trim() + '\n';

    // 4. Deploy hosts file safely
    const tempHostsPath = path.join(__dirname, 'hosts.tmp');
    fs.writeFileSync(tempHostsPath, cleanContent, 'utf8');

    // PowerShell copy command (runs elevated if backend is not elevated)
    const copyCommand = `Copy-Item -Path "${tempHostsPath}" -Destination "${HOSTS_PATH}" -Force`;
    
    try {
      // Execute copying via our firewall PowerShell runner
      // If we are not admin, it will prompt UAC once to write the hosts file
      await firewall.isAdmin().then(admin => {
        // Run PowerShell, elevating if not admin
        return new Promise((resolve, reject) => {
          const escapedCommand = copyCommand.replace(/"/g, '`"');
          let shellCommand;
          
          if (!admin) {
            shellCommand = `powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process powershell -ArgumentList '-NoProfile -ExecutionPolicy Bypass -Command ${escapedCommand}' -Verb RunAs -WindowStyle Hidden -Wait"`;
          } else {
            shellCommand = `powershell -NoProfile -ExecutionPolicy Bypass -Command "${copyCommand}"`;
          }
          
          exec(shellCommand, (error, stdout, stderr) => {
            if (error) reject(new Error(stderr || error.message));
            else resolve();
          });
        });
      });

      // Cleanup temp file
      if (fs.existsSync(tempHostsPath)) {
        fs.unlinkSync(tempHostsPath);
      }
      
      // Persist active settings in config
      const config = loadConfig();
      config.telemetryEnabled = activeCategories;
      saveConfig(config);

      return { success: true, elevated: !isElevated };
    } catch (err) {
      if (fs.existsSync(tempHostsPath)) {
        fs.unlinkSync(tempHostsPath);
      }
      throw new Error('Permission denied. Failed to apply telemetry rules. Did you decline the UAC prompt?');
    }
  } catch (err) {
    console.error('Error applying telemetry blocks:', err);
    throw err;
  }
}

// Get current telemetry block state
function getTelemetryStatus() {
  const config = loadConfig();
  const blocklist = loadBlocklist();
  const status = {};
  
  for (const [category, domains] of Object.entries(blocklist)) {
    status[category] = {
      enabled: config.telemetryEnabled[category] || false,
      count: domains.length
    };
  }
  
  return status;
}

module.exports = {
  loadConfig,
  saveConfig,
  applyTelemetryBlocks,
  getTelemetryStatus
};
