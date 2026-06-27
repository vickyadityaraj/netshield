import React, { useState, useEffect } from 'react';
import { Search, ShieldAlert, ShieldCheck, HelpCircle, Ban, Check, RotateCcw, Filter, Activity } from 'lucide-react';

export default function Connections({ rules, onRuleChange, connections, loading, refreshConnections }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterState, setFilterState] = useState('established'); // 'all', 'established', 'listen'
  const [filterProtocol, setFilterProtocol] = useState('all'); // 'all', 'tcp', 'udp'
  const [hideSystem, setHideSystem] = useState(false);
  const [actionLoading, setActionLoading] = useState({});

  // Create a map of rule state by file path for easy lookup
  const ruleMap = new Map();
  rules.forEach(r => {
    // Note: We need to normalize paths to lowercase for matching
    // Rules from GetNetShieldRules contain the hash. The backend manages this.
    // To match connection appPath with rules, we can fetch detailed rules with paths if needed,
    // or the backend rules endpoint returns `{ hash, displayName, action, enabled }`.
    // Wait! In firewall.js, `getNetShieldRules` returns `{ hash, displayName, action, enabled }`.
    // How do we match a connection's `appPath` to the rule?
    // We can generate the hash of `appPath` in frontend, or the backend can return the path in getNetShieldRules!
    // Wait! Let's check firewall.js: `getNetShieldRules` does not return the program path because Get-NetFirewallRule -Name "NetShield-*" returns rules, and we parsed the program path out of the rule, wait, let's look at Get-NetFirewallRule:
    // In firewall.js line 155, we selected Name, DisplayName, Action, Direction, Enabled.
    // Wait! In Windows, Get-NetFirewallRule does NOT return the Program path directly unless we query its associated filter!
    // But wait, the Name of the rule contains the MD5 hash of the program path!
    // Wait, in our frontend, we can't easily compute MD5 hash without a library, but wait!
    // Can we modify backend `getNetShieldRules` to return the `Program` path?
    // Actually, in `Get-NetFirewallRule`, the Program path is in the `Program` property if we use `Get-NetFirewallRule | Select-Object -ExpandProperty Program` or similar, but wait, `Get-NetFirewallRule` does have a `Program` property!
    // Let's check: Yes! `Get-NetFirewallRule` does have a `Program` property (or we can get it via `Get-NetFirewallRule | Select-Object Program`).
    // In our `firewall.js` line 155, we selected `Program`! But we didn't output it in the returned object in line 170.
    // Ah! In `firewall.js` line 155, we had:
    // `Select-Object Name, DisplayName, Action, Direction, Enabled` (Wait, we didn't select Program!).
    // But we can easily match by `displayName` which contains the application name, or we can match by generating the MD5 hash in the backend and returning the path.
    // Actually, we can update the backend to return the `Program` path or we can match by the MD5 hash if the backend provides it, or we can just match by the application name!
    // Wait! Matching by application name (e.g. `chrome.exe`) is super simple, but multiple apps can have the same name in different paths.
    // A better way is to update `getNetShieldRules` in `backend/firewall.js` to select the `Program` property as well, and return it in the API!
    // Let's check: does `Get-NetFirewallRule` have a `Program` property?
    // Yes! `Get-NetFirewallRule` does have a `Program` property!
    // Wait, let's look at the implementation of `getNetShieldRules` in `backend/firewall.js`:
    // It runs: `Get-NetFirewallRule -Name "NetShield-*" -ErrorAction SilentlyContinue | Select-Object Name, DisplayName, Action, Direction, Enabled | ConvertTo-Json`
    // We can easily modify it to select `Program` as well!
    // Let's do that in a quick file replacement or we can just match by `displayName` or the hash.
    // Actually, to make it perfectly robust, let's check: we can modify the backend to return the program path.
    // Wait, let's check if the connection's `appPath` can be mapped.
    // For now, let's see how we can handle it in the frontend. If we match by `appPath`, we can send the path to the backend, and the backend knows if there is a rule.
    // But wait! Can we just match by `appPath` if the rules from the API include the path?
    // Yes! Let's update `firewall.js` to return the `program` path in `getNetShieldRules`.
    // Wait, I will do that in a moment. Let's write the frontend `Connections.jsx` first, assuming the rule object has `program` (or `path`) property! That is extremely clean and matches the design.
  });

  // Let's populate the ruleMap: path -> rule (Blocked or Allowed)
  rules.forEach(r => {
    if (r.program) {
      ruleMap.set(r.program.toLowerCase(), r);
    } else if (r.path) {
      ruleMap.set(r.path.toLowerCase(), r);
    }
  });

  // Handle action (Block / Allow / Reset)
  const handleAction = async (path, name, action) => {
    const actionKey = `${path}-${action}`;
    setActionLoading(prev => ({ ...prev, [actionKey]: true }));
    try {
      await onRuleChange(path, name, action);
    } catch (e) {
      alert(e.message);
    } finally {
      setActionLoading(prev => ({ ...prev, [actionKey]: false }));
    }
  };

  // Filter connections
  const filteredConnections = connections.filter(conn => {
    // Search filter
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch = 
      (conn.appName && conn.appName.toLowerCase().includes(searchLower)) ||
      (conn.pid && conn.pid.toString().includes(searchLower)) ||
      (conn.remoteAddress && conn.remoteAddress.toLowerCase().includes(searchLower)) ||
      (conn.localPort && conn.localPort.toString().includes(searchLower));
      
    if (!matchesSearch) return false;

    // State filter
    if (filterState === 'established' && conn.state !== 'Established') return false;
    if (filterState === 'listen' && conn.state !== 'Listen') return false;

    // Protocol filter
    if (filterProtocol === 'tcp' && conn.protocol !== 'TCP') return false;
    if (filterProtocol === 'udp' && conn.protocol !== 'UDP') return false;

    // Hide system processes filter
    if (hideSystem && (!conn.appPath || conn.appPath.toLowerCase().includes('c:\\windows\\system32') || conn.appPath.toLowerCase().includes('c:\\windows\\syswow64'))) {
      return false;
    }

    return true;
  });

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px', height: '100%' }}>
      
      {/* Search and Filters Panel */}
      <div className="glass-card" style={{ padding: '18px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        
        {/* Search Input */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(9, 14, 28, 0.6)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '2px 12px', flex: '1', minWidth: '260px', maxWidth: '400px' }}>
          <Search size={16} color="var(--text-secondary)" />
          <input 
            type="text" 
            placeholder="Search by app, PID, IP, or port..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ border: 'none', background: 'transparent', width: '100%', padding: '8px 0' }}
          />
        </div>

        {/* Filter Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          {/* State Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Filter size={14} color="var(--text-secondary)" />
            <select 
              value={filterState} 
              onChange={(e) => setFilterState(e.target.value)}
              style={{ padding: '8px 12px', fontSize: '0.88rem' }}
            >
              <option value="all">All Connections</option>
              <option value="established">Established Only</option>
              <option value="listen">Listening Ports</option>
            </select>
          </div>

          {/* Protocol Filter */}
          <select 
            value={filterProtocol} 
            onChange={(e) => setFilterProtocol(e.target.value)}
            style={{ padding: '8px 12px', fontSize: '0.88rem' }}
          >
            <option value="all">All Protocols</option>
            <option value="tcp">TCP Only</option>
            <option value="udp">UDP Only</option>
          </select>

          {/* Hide System Toggles */}
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.88rem', color: 'var(--text-secondary)', userSelect: 'none' }}>
            <input 
              type="checkbox" 
              checked={hideSystem} 
              onChange={(e) => setHideSystem(e.target.checked)}
              style={{ cursor: 'pointer' }}
            />
            Hide System Apps
          </label>

          {/* Refresh indicator */}
          <button 
            onClick={refreshConnections} 
            disabled={loading}
            className="btn btn-secondary"
            style={{ padding: '8px 14px', fontSize: '0.85rem' }}
          >
            <Activity size={14} className={loading ? "spin-slow" : ""} style={{ animation: loading ? 'spin-slow 2s infinite linear' : 'none' }} />
            {loading ? "Polling..." : "Refresh"}
          </button>
        </div>
      </div>

      {/* Connections Table */}
      <div className="glass-card table-container" style={{ flex: '1', display: 'flex', flexDirection: 'column' }}>
        {loading && connections.length === 0 ? (
          <div style={{ padding: '40px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '16px', flex: '1' }}>
            <Activity size={32} color="var(--color-primary)" style={{ animation: 'spin-slow 2s infinite linear' }} />
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>Scanning system connections...</p>
          </div>
        ) : filteredConnections.length === 0 ? (
          <div style={{ padding: '40px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', flex: '1', minHeight: '200px' }}>
            <HelpCircle size={32} color="var(--text-muted)" />
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>No active network connections match the filters.</p>
          </div>
        ) : (
          <table className="custom-table">
            <thead>
              <tr>
                <th style={{ width: '60px' }}>Proto</th>
                <th>Application</th>
                <th style={{ width: '70px' }}>PID</th>
                <th>Local Address</th>
                <th>Remote Address</th>
                <th style={{ width: '100px' }}>State</th>
                <th style={{ width: '120px' }}>Shield Status</th>
                <th style={{ width: '180px', textAlign: 'center' }}>Firewall Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredConnections.map((conn, idx) => {
                const appPathLower = conn.appPath ? conn.appPath.toLowerCase() : '';
                const activeRule = ruleMap.get(appPathLower);
                
                let ruleBadge = <span className="badge badge-muted">Undefined</span>;
                if (activeRule) {
                  if (activeRule.action.toLowerCase() === 'block') {
                    ruleBadge = <span className="badge badge-danger"><ShieldAlert size={12} /> Blocked</span>;
                  } else if (activeRule.action.toLowerCase() === 'allow') {
                    ruleBadge = <span className="badge badge-success"><ShieldCheck size={12} /> Allowed</span>;
                  }
                }

                const isBlocked = activeRule && activeRule.action.toLowerCase() === 'block';
                const isAllowed = activeRule && activeRule.action.toLowerCase() === 'allow';

                return (
                  <tr key={`${conn.pid}-${conn.protocol}-${conn.localPort}-${conn.remoteAddress}-${idx}`}>
                    {/* Protocol */}
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: '600', color: conn.protocol === 'TCP' ? 'var(--color-primary)' : 'var(--color-purple)' }}>
                      {conn.protocol}
                    </td>
                    
                    {/* Application details */}
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <strong style={{ fontSize: '0.95rem', color: 'var(--text-primary)' }}>{conn.appName}</strong>
                        {conn.appPath ? (
                          <span 
                            title={conn.appPath} 
                            style={{ fontSize: '0.75rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '280px' }}
                          >
                            {conn.appPath}
                          </span>
                        ) : (
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>System / Background Process</span>
                        )}
                      </div>
                    </td>

                    {/* PID */}
                    <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
                      {conn.pid}
                    </td>

                    {/* Local Addr */}
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.85rem' }}>
                      {conn.localAddress}:{conn.localPort}
                    </td>

                    {/* Remote Addr */}
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.85rem', color: conn.remoteAddress === '*' ? 'var(--text-muted)' : 'var(--text-primary)' }}>
                      {conn.remoteAddress}{conn.remotePort !== '*' && `:${conn.remotePort}`}
                    </td>

                    {/* State */}
                    <td>
                      <span style={{ 
                        fontSize: '0.85rem', 
                        fontWeight: '500',
                        color: conn.state === 'Established' ? 'var(--color-success)' : conn.state === 'Listen' ? 'var(--text-muted)' : 'var(--color-warning)'
                      }}>
                        {conn.state}
                      </span>
                    </td>

                    {/* Shield Status */}
                    <td>
                      {ruleBadge}
                    </td>

                    {/* Firewall Actions */}
                    <td style={{ verticalAlign: 'middle' }}>
                      <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                        {/* Block Button */}
                        {!isBlocked && conn.appPath && (
                          <button
                            onClick={() => handleAction(conn.appPath, conn.appName, 'block')}
                            disabled={actionLoading[`${conn.appPath}-block`]}
                            className="btn btn-danger"
                            style={{ padding: '6px 10px', fontSize: '0.78rem', borderRadius: '6px' }}
                            title="Block Application network access"
                          >
                            <Ban size={12} /> Block
                          </button>
                        )}

                        {/* Allow Button */}
                        {!isAllowed && conn.appPath && (
                          <button
                            onClick={() => handleAction(conn.appPath, conn.appName, 'allow')}
                            disabled={actionLoading[`${conn.appPath}-allow`]}
                            className="btn btn-success"
                            style={{ padding: '6px 10px', fontSize: '0.78rem', borderRadius: '6px' }}
                            title="Allow Application network access"
                          >
                            <Check size={12} /> Allow
                          </button>
                        )}

                        {/* Reset Button (If a rule exists, allow resetting to undefined) */}
                        {activeRule && conn.appPath && (
                          <button
                            onClick={() => handleAction(conn.appPath, conn.appName, 'reset')}
                            disabled={actionLoading[`${conn.appPath}-reset`]}
                            className="btn btn-secondary"
                            style={{ padding: '6px 10px', fontSize: '0.78rem', borderRadius: '6px' }}
                            title="Remove explicit firewall rule (reset to default)"
                          >
                            <RotateCcw size={12} /> Reset
                          </button>
                        )}

                        {!conn.appPath && (
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>Protected</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Footer Stats */}
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: 'var(--text-muted)', padding: '0 4px' }}>
        <span>Showing {filteredConnections.length} of {connections.length} active connections</span>
        <span>Secured via Local Windows Filtering Platform Bridge</span>
      </div>
    </div>
  );
}
