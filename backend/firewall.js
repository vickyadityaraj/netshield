const { exec } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// Helper to run PowerShell commands safely
function runPowerShell(command, elevate = false) {
  return new Promise((resolve, reject) => {
    // Determine if we should use a temporary script file.
    // We use a script file if we need elevation OR if the command contains double quotes or newlines.
    const useScript = elevate || command.includes('"') || command.includes('\n');
    
    if (useScript) {
      const tempScriptId = crypto.randomUUID();
      const tempScriptPath = path.join(__dirname, `temp_${tempScriptId}.ps1`);
      
      try {
        // Write the raw command to a temp file (with UTF-8 BOM so PowerShell parses it perfectly)
        // Prepend $ErrorActionPreference = "Stop" to force PowerShell to exit with an error code on cmdlet failure
        fs.writeFileSync(tempScriptPath, '\ufeff$ErrorActionPreference = "Stop"\n' + command, 'utf8');
      } catch (err) {
        return reject(new Error(`Failed to write temporary script: ${err.message}`));
      }
      
      let shellCommand;
      if (elevate) {
        // Run the script with elevation (UAC prompt)
        // We double-single-quote the path so spaces are handled correctly by PowerShell's -ArgumentList parser
        // We prepend $ErrorActionPreference = 'Stop' so that if Start-Process itself fails (e.g. UAC blocked), it exits with an error code
        shellCommand = `powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference = 'Stop'; Start-Process powershell -ArgumentList '-NoProfile -ExecutionPolicy Bypass -File ''${tempScriptPath}''' -Verb RunAs -WindowStyle Hidden -Wait"`;
      } else {
        // Run the script directly without elevation (quotes inside are preserved perfectly on disk)
        shellCommand = `powershell -NoProfile -ExecutionPolicy Bypass -File "${tempScriptPath}"`;
      }
      
      exec(shellCommand, { maxBuffer: 15 * 1024 * 1024 }, (error, stdout, stderr) => {
        // Clean up the script file immediately
        try {
          if (fs.existsSync(tempScriptPath)) {
            fs.unlinkSync(tempScriptPath);
          }
        } catch (e) {
          console.error('Error deleting temp script:', e);
        }
        
        if (error) {
          reject(new Error(stderr || error.message));
        } else {
          resolve(stdout.trim());
        }
      });
    } else {
      // Standard direct execution for simple query commands with no quotes or newlines
      const shellCommand = `powershell -NoProfile -ExecutionPolicy Bypass -Command "${command}"`;
      exec(shellCommand, { maxBuffer: 15 * 1024 * 1024 }, (error, stdout, stderr) => {
        if (error) {
          reject(new Error(stderr || error.message));
        } else {
          resolve(stdout.trim());
        }
      });
    }
  });
}

// Check if running as administrator
async function isAdmin() {
  try {
    const result = await runPowerShell('([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)');
    return result === 'True';
  } catch (err) {
    return false;
  }
}

// Generate a unique rule ID based on the file path to avoid escaping issues
function getRuleId(filePath, action) {
  const hash = crypto.createHash('md5').update(filePath.toLowerCase()).digest('hex');
  return `NetShield-${action}-${hash}`;
}

// Get all active TCP/UDP connections mapped to processes
async function getActiveConnections() {
  try {
    // 1. Fetch active processes
    const processCmd = 'Get-Process | Select-Object Id, Name, Path, Description | ConvertTo-Json -Compress';
    const processOutput = await runPowerShell(processCmd);
    const processMap = new Map();
    
    if (processOutput) {
      try {
        const parsed = JSON.parse(processOutput);
        const procList = Array.isArray(parsed) ? parsed : [parsed];
        procList.forEach(p => {
          if (p && p.Id) {
            processMap.set(p.Id, {
              name: p.Name,
              path: p.Path || null,
              description: p.Description || ''
            });
          }
        });
      } catch (e) {
        console.error('Error parsing processes JSON:', e);
      }
    }

    // 2. Fetch TCP connections
    const tcpCmd = 'Get-NetTCPConnection -ErrorAction SilentlyContinue | Select-Object LocalAddress, LocalPort, RemoteAddress, RemotePort, State, OwningProcess | ConvertTo-Json -Compress';
    const tcpOutput = await runPowerShell(tcpCmd);
    const connections = [];

    if (tcpOutput) {
      try {
        const parsed = JSON.parse(tcpOutput);
        const tcpList = Array.isArray(parsed) ? parsed : [parsed];
        tcpList.forEach(c => {
          if (!c) return;
          const proc = processMap.get(c.OwningProcess) || { name: 'Unknown', path: null, description: '' };
          
          // Map connection state code to human readable string
          // 2 = Listen, 5 = Established, 4 = SynReceived, 3 = SynSent, etc.
          let stateStr = 'Unknown';
          if (c.State === 2) stateStr = 'Listen';
          else if (c.State === 5) stateStr = 'Established';
          else if (c.State === 4) stateStr = 'SynReceived';
          else if (c.State === 3) stateStr = 'SynSent';
          else stateStr = `State-${c.State}`;

          // Only include standard states we care about to avoid noise
          const relevantStates = ['Established', 'Listen', 'SynReceived', 'SynSent'];
          if (!relevantStates.includes(stateStr)) return;

          connections.push({
            protocol: 'TCP',
            localAddress: c.LocalAddress,
            localPort: c.LocalPort,
            remoteAddress: c.RemoteAddress,
            remotePort: c.RemotePort,
            state: stateStr,
            pid: c.OwningProcess,
            appName: proc.name,
            appPath: proc.path,
            appDescription: proc.description
          });
        });
      } catch (e) {
        console.error('Error parsing TCP connections JSON:', e);
      }
    }

    // 3. Fetch UDP endpoints
    const udpCmd = 'Get-NetUDPEndpoint -ErrorAction SilentlyContinue | Select-Object LocalAddress, LocalPort, OwningProcess | ConvertTo-Json -Compress';
    const udpOutput = await runPowerShell(udpCmd);
    if (udpOutput) {
      try {
        const parsed = JSON.parse(udpOutput);
        const udpList = Array.isArray(parsed) ? parsed : [parsed];
        udpList.forEach(c => {
          if (!c) return;
          const proc = processMap.get(c.OwningProcess) || { name: 'Unknown', path: null, description: '' };
          connections.push({
            protocol: 'UDP',
            localAddress: c.LocalAddress,
            localPort: c.LocalPort,
            remoteAddress: '*',
            remotePort: '*',
            state: 'Active',
            pid: c.OwningProcess,
            appName: proc.name,
            appPath: proc.path,
            appDescription: proc.description
          });
        });
      } catch (e) {
        console.error('Error parsing UDP endpoints JSON:', e);
      }
    }

    return connections;
  } catch (err) {
    console.error('Error getting active connections:', err);
    throw err;
  }
}

// Get all firewall rules created by NetShield
async function getNetShieldRules() {
  try {
    // We query both the rule and join it with its application filter to get the Program path
    const cmd = 'Get-NetFirewallRule -Name "NetShield-*" -ErrorAction SilentlyContinue | ForEach-Object { $app = $_ | Get-NetFirewallApplicationFilter; [PSCustomObject]@{ Name = $_.Name; DisplayName = $_.DisplayName; Action = $_.Action; Direction = $_.Direction; Enabled = $_.Enabled; Program = $app.Program } } | ConvertTo-Json -Compress';
    const output = await runPowerShell(cmd);
    
    if (!output) return [];
    
    const parsed = JSON.parse(output);
    const rules = Array.isArray(parsed) ? parsed : [parsed];
    
    // Group rules by application (matching the hashes in the Name)
    const ruleMap = new Map();
    
    for (const r of rules) {
      if (!r || !r.Name) continue;
      // NetShield-Action-Hash
      const parts = r.Name.split('-');
      if (parts.length < 3) continue;
      
      const ruleType = parts[1]; // BlockOut, BlockIn, AllowOut, AllowIn, Custom
      const hash = parts[2];
      
      // Ignore custom rules here (they are managed in the custom rules tab)
      if (ruleType === 'Custom') continue;
      
      // Determine base action: Block or Allow
      let action = 'Block';
      if (ruleType.toLowerCase().includes('allow')) {
        action = 'Allow';
      }
      
      if (!ruleMap.has(hash)) {
        // Clean up display name (remove prefixes and direction tags)
        let cleanedName = r.DisplayName
          .replace('NetShield Block - ', '')
          .replace('NetShield Allow - ', '')
          .replace(' (Outbound)', '')
          .replace(' (Inbound)', '');

        ruleMap.set(hash, {
          hash,
          displayName: cleanedName,
          action: action, // Block or Allow
          enabled: r.Enabled === 1 || r.Enabled === true,
          program: r.Program || null
        });
      }
    }
    
    return Array.from(ruleMap.values());
  } catch (err) {
    console.error('Error getting NetShield rules:', err);
    return [];
  }
}

// Block an application by executable path
async function blockApplication(filePath, appName) {
  const isElevated = await isAdmin();
  const blockOutId = getRuleId(filePath, 'BlockOut');
  const blockInId = getRuleId(filePath, 'BlockIn');
  const allowOutId = getRuleId(filePath, 'AllowOut');
  const allowInId = getRuleId(filePath, 'AllowIn');

  // We remove any existing NetShield rules (block or allow) for this app first
  const clearCmd = `
    Remove-NetFirewallRule -Name "${blockOutId}" -ErrorAction SilentlyContinue;
    Remove-NetFirewallRule -Name "${blockInId}" -ErrorAction SilentlyContinue;
    Remove-NetFirewallRule -Name "${allowOutId}" -ErrorAction SilentlyContinue;
    Remove-NetFirewallRule -Name "${allowInId}" -ErrorAction SilentlyContinue;
  `.replace(/\s+/g, ' ');

  // Command to create explicit block rules (Inbound and Outbound)
  const blockCmd = `
    ${clearCmd}
    New-NetFirewallRule -DisplayName "NetShield Block - ${appName} (Outbound)" -Name "${blockOutId}" -Direction Outbound -Program "${filePath}" -Action Block -Enabled True;
    New-NetFirewallRule -DisplayName "NetShield Block - ${appName} (Inbound)" -Name "${blockInId}" -Direction Inbound -Program "${filePath}" -Action Block -Enabled True;
  `.replace(/\s+/g, ' ');

  try {
    await runPowerShell(blockCmd, !isElevated);
    return { success: true, state: 'Blocked', elevated: !isElevated };
  } catch (err) {
    console.error('Error blocking application:', err);
    throw new Error('Failed to block application. UAC elevation may have been rejected.');
  }
}

// Allow an application by executable path
async function allowApplication(filePath, appName) {
  const isElevated = await isAdmin();
  const blockOutId = getRuleId(filePath, 'BlockOut');
  const blockInId = getRuleId(filePath, 'BlockIn');
  const allowOutId = getRuleId(filePath, 'AllowOut');
  const allowInId = getRuleId(filePath, 'AllowIn');

  // We remove any existing NetShield rules (block or allow) for this app first
  const clearCmd = `
    Remove-NetFirewallRule -Name "${blockOutId}" -ErrorAction SilentlyContinue;
    Remove-NetFirewallRule -Name "${blockInId}" -ErrorAction SilentlyContinue;
    Remove-NetFirewallRule -Name "${allowOutId}" -ErrorAction SilentlyContinue;
    Remove-NetFirewallRule -Name "${allowInId}" -ErrorAction SilentlyContinue;
  `.replace(/\s+/g, ' ');

  // Command to create explicit allow rules (Inbound and Outbound)
  const allowCmd = `
    ${clearCmd}
    New-NetFirewallRule -DisplayName "NetShield Allow - ${appName} (Outbound)" -Name "${allowOutId}" -Direction Outbound -Program "${filePath}" -Action Allow -Enabled True;
    New-NetFirewallRule -DisplayName "NetShield Allow - ${appName} (Inbound)" -Name "${allowInId}" -Direction Inbound -Program "${filePath}" -Action Allow -Enabled True;
  `.replace(/\s+/g, ' ');

  try {
    await runPowerShell(allowCmd, !isElevated);
    return { success: true, state: 'Allowed', elevated: !isElevated };
  } catch (err) {
    console.error('Error allowing application:', err);
    throw new Error('Failed to allow application. UAC elevation may have been rejected.');
  }
}

// Reset an application to undefined (remove all NetShield rules for it)
async function resetApplication(filePath) {
  const isElevated = await isAdmin();
  const blockOutId = getRuleId(filePath, 'BlockOut');
  const blockInId = getRuleId(filePath, 'BlockIn');
  const allowOutId = getRuleId(filePath, 'AllowOut');
  const allowInId = getRuleId(filePath, 'AllowIn');

  const clearCmd = `
    Remove-NetFirewallRule -Name "${blockOutId}" -ErrorAction SilentlyContinue;
    Remove-NetFirewallRule -Name "${blockInId}" -ErrorAction SilentlyContinue;
    Remove-NetFirewallRule -Name "${allowOutId}" -ErrorAction SilentlyContinue;
    Remove-NetFirewallRule -Name "${allowInId}" -ErrorAction SilentlyContinue;
  `.replace(/\s+/g, ' ');

  try {
    await runPowerShell(clearCmd, !isElevated);
    return { success: true, state: 'Undefined', elevated: !isElevated };
  } catch (err) {
    console.error('Error resetting application:', err);
    throw new Error('Failed to reset application. UAC elevation may have been rejected.');
  }
}

// Add a custom firewall rule
async function addCustomRule({ name, direction, protocol, remoteIp, remotePort, action }) {
  const isElevated = await isAdmin();
  const ruleId = `NetShield-Custom-${crypto.createHash('md5').update(`${name}-${direction}-${protocol}-${remoteIp}-${remotePort}`).digest('hex')}`;
  
  let cmd = `New-NetFirewallRule -DisplayName "NetShield Custom - ${name}" -Name "${ruleId}" -Direction ${direction} -Action ${action} -Enabled True`;
  
  if (protocol && protocol !== 'Any') {
    cmd += ` -Protocol ${protocol}`;
  }
  if (remoteIp && remoteIp !== '*') {
    cmd += ` -RemoteAddress "${remoteIp}"`;
  }
  if (remotePort && remotePort !== '*' && protocol !== 'Any') {
    cmd += ` -RemotePort "${remotePort}"`;
  }

  try {
    await runPowerShell(cmd, !isElevated);
    return { success: true, id: ruleId, elevated: !isElevated };
  } catch (err) {
    console.error('Error adding custom rule:', err);
    throw new Error('Failed to create custom rule. UAC elevation may have been rejected.');
  }
}

// Remove a custom firewall rule
async function removeCustomRule(ruleId) {
  const isElevated = await isAdmin();
  const cmd = `Remove-NetFirewallRule -Name "${ruleId}"`;
  
  try {
    await runPowerShell(cmd, !isElevated);
    return { success: true, elevated: !isElevated };
  } catch (err) {
    console.error('Error removing custom rule:', err);
    throw new Error('Failed to delete custom rule. UAC elevation may have been rejected.');
  }
}

// Get unique running user applications
async function getRunningApps() {
  try {
    // Group running processes by executable path, take the first of each group, and return Name, Path, Description
    const cmd = 'Get-Process | Where-Object {$_.Path -ne $null} | Group-Object Path | ForEach-Object {$_.Group[0]} | Select-Object Name, Path, Description | ConvertTo-Json -Compress';
    const output = await runPowerShell(cmd);
    
    if (!output) return [];
    
    const parsed = JSON.parse(output);
    const list = Array.isArray(parsed) ? parsed : [parsed];
    
    return list.map(p => ({
      name: p.Name,
      path: p.Path || null,
      description: p.Description || ''
    })).filter(p => {
      if (!p.path) return false; // Safe filter: ignore processes with null or empty paths
      const pathL = p.path.toLowerCase();
      // Safe filter: hide standard Windows system paths to protect critical OS services from being blocked
      return !pathL.includes('c:\\windows\\system32') && 
             !pathL.includes('c:\\windows\\syswow64') && 
             !pathL.includes('c:\\windows\\systemapps') &&
             !pathL.includes('c:\\windows\\assembly') &&
             !pathL.includes('c:\\windows\\microsoft.net');
    });
  } catch (err) {
    console.error('Error getting running apps:', err);
    return [];
  }
}

// Detect active third-party firewalls
async function getThirdPartyFirewall() {
  try {
    const cmd = 'Get-CimInstance -Namespace root/SecurityCenter2 -ClassName FirewallProduct | Select-Object displayName | ConvertTo-Json -Compress';
    const output = await runPowerShell(cmd);
    if (!output) return null;
    
    const parsed = JSON.parse(output);
    const products = Array.isArray(parsed) ? parsed : [parsed];
    
    // Filter out Windows Defender/Firewall if they appear
    const active = products.filter(p => p && p.displayName && 
      !p.displayName.toLowerCase().includes('windows defender') && 
      !p.displayName.toLowerCase().includes('windows firewall')
    );
    
    if (active.length > 0) {
      return active[0].displayName;
    }
    return null;
  } catch (err) {
    console.error('Error getting third party firewall:', err);
    return null;
  }
}

module.exports = {
  isAdmin,
  getActiveConnections,
  getNetShieldRules,
  blockApplication,
  allowApplication,
  resetApplication,
  addCustomRule,
  removeCustomRule,
  getRunningApps,
  getThirdPartyFirewall
};
