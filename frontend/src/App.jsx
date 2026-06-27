import React, { useState, useEffect, useCallback } from 'react';
import { 
  Shield, 
  Activity, 
  Ban, 
  EyeOff, 
  Network, 
  FileText, 
  Settings, 
  AlertTriangle, 
  CheckCircle,
  Menu,
  X,
  Globe
} from 'lucide-react';

import Dashboard from './components/Dashboard';
import Cutoff from './components/Cutoff';
import Connections from './components/Connections';
import AppRules from './components/AppRules';
import Telemetry from './components/Telemetry';
import CustomRules from './components/CustomRules';
import SecurityLogs from './components/SecurityLogs';

const API_BASE = 'http://127.0.0.1:3010/api';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [status, setStatus] = useState({ isAdmin: false, telemetry: {} });
  const [stats, setStats] = useState({ connectionsCount: 0, rulesCount: 0, blockedCount: 0, allowedCount: 0 });
  const [connections, setConnections] = useState([]);
  const [rules, setRules] = useState([]);
  const [customRules, setCustomRules] = useState([]);
  const [logs, setLogs] = useState([]);
  const [connectionHistory, setConnectionHistory] = useState([0]);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showFwModal, setShowFwModal] = useState(false);

  // Curated Telemetry Blocklist (Hardcoded for domain auditing in frontend)
  const [blocklist, setBlocklist] = useState({
    windows_core: [
      "v10.events.data.microsoft.com", "v20.events.data.microsoft.com", "telemetry.microsoft.com",
      "watson.telemetry.microsoft.com", "settings-win.data.microsoft.com", "v10.vortex-win.data.microsoft.com",
      "diagnostics.support.microsoft.com", "choice.microsoft.com", "choice.microsoft.com.nstac.net",
      "df.telemetry.microsoft.com", "reports.wes.df.telemetry.microsoft.com", "sqm.telemetry.microsoft.com",
      "sqm.df.telemetry.microsoft.com", "telemetry.urs.microsoft.com", "survey.watson.microsoft.com",
      "watson.ppe.telemetry.microsoft.com", "statsfe1.ws.microsoft.com", "statsfe2.ws.microsoft.com"
    ],
    windows_extra: [
      "settings-sandbox.data.microsoft.com", "telemetry.appex.bing.net", "feedback.windows.com",
      "feedback.microsoft-hohm.com", "diagnosticssandbox.support.microsoft.com"
    ],
    office_teams: [
      "diagnostics.office.com", "ocas.telemetry.microsoft.com", "telemetry.office.com",
      "nexus.officeapps.live.com", "officeclient.microsoft.com", "config.teams.microsoft.com",
      "teams.events.data.microsoft.com"
    ],
    ad_networks: [
      "a.ads2.msn.com", "b.ads2.msn.com", "ad.doubleclick.net", "googleads.g.doubleclick.net",
      "pagead2.googlesyndication.com", "pubads.g.doubleclick.net", "securepubads.g.doubleclick.net",
      "ads.msn.com", "rad.msn.com"
    ]
  });

  // Fetch Status
  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/status`);
      const data = await res.json();
      if (data.success) {
        setStatus(data);
      }
    } catch (err) {
      console.error('Error fetching status:', err);
    }
  }, []);

  // Fetch Rules
  const fetchRules = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/rules`);
      const data = await res.json();
      if (data.success) {
        setRules(data.rules || []);
        
        // Count blocked vs allowed
        let blocked = 0;
        let allowed = 0;
        data.rules.forEach(r => {
          if (r.action.toLowerCase() === 'block') blocked++;
          else if (r.action.toLowerCase() === 'allow') allowed++;
        });
        
        setStats(prev => ({
          ...prev,
          rulesCount: data.count,
          blockedCount: blocked,
          allowedCount: allowed
        }));
      }
    } catch (err) {
      console.error('Error fetching rules:', err);
    }
  }, []);

  // Fetch Connections
  const fetchConnections = useCallback(async (isPolling = false) => {
    if (!isPolling) setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/connections`);
      const data = await res.json();
      if (data.success) {
        setConnections(data.connections || []);
        setStats(prev => ({
          ...prev,
          connectionsCount: data.count
        }));
        
        // Update connection history sparkline
        setConnectionHistory(prev => {
          const updated = [...prev, data.count];
          // Keep last 30 data points
          if (updated.length > 30) {
            return updated.slice(updated.length - 30);
          }
          return updated;
        });
      }
    } catch (err) {
      console.error('Error fetching connections:', err);
    } finally {
      if (!isPolling) setLoading(false);
    }
  }, []);

  // Fetch Custom Rules
  const fetchCustomRules = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/custom-rules`);
      const data = await res.json();
      if (data.success) {
        setCustomRules(data.rules || []);
      }
    } catch (err) {
      console.error('Error fetching custom rules:', err);
    }
  }, []);

  // Fetch Logs
  const fetchLogs = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/logs`);
      const data = await res.json();
      if (data.success) {
        setLogs(data.logs || []);
      }
    } catch (err) {
      console.error('Error fetching logs:', err);
    }
  }, []);

  // Initialize data
  useEffect(() => {
    const init = async () => {
      await Promise.all([
        fetchStatus(),
        fetchRules(),
        fetchConnections(),
        fetchCustomRules(),
        fetchLogs()
      ]);
      setLoading(false);
    };
    init();
  }, [fetchStatus, fetchRules, fetchConnections, fetchCustomRules, fetchLogs]);

  // Establish background polling loop for active connections & status
  useEffect(() => {
    const interval = setInterval(() => {
      fetchConnections(true);
      fetchStatus();
    }, 3000); // Poll every 3 seconds
    
    return () => clearInterval(interval);
  }, [fetchConnections, fetchStatus]);

  // Handle Application Rule changes (Block / Allow / Reset)
  const handleRuleChange = async (path, name, action) => {
    let endpoint = 'reset';
    if (action === 'block') endpoint = 'block';
    else if (action === 'allow') endpoint = 'allow';
    
    const res = await fetch(`${API_BASE}/rules/${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path, name })
    });
    
    const data = await res.json();
    if (!data.success) {
      throw new Error(data.error || 'Failed to update rule');
    }
    
    // Refresh rule & connection logs
    await Promise.all([
      fetchRules(),
      fetchConnections(true),
      fetchLogs()
    ]);
    return data;
  };

  // Handle Telemetry Toggle
  const handleToggleTelemetry = async (categories) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/telemetry/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categories })
      });
      
      const data = await res.json();
      if (!data.success) {
        throw new Error(data.error || 'Failed to apply telemetry settings');
      }
      
      await Promise.all([
        fetchStatus(),
        fetchLogs()
      ]);
    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Handle Custom Rule Add
  const handleAddCustomRule = async (rule) => {
    const res = await fetch(`${API_BASE}/custom-rules`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(rule)
    });
    const data = await res.json();
    if (!data.success) {
      throw new Error(data.error || 'Failed to create custom rule');
    }
    await Promise.all([
      fetchCustomRules(),
      fetchLogs()
    ]);
  };

  // Handle Custom Rule Delete
  const handleDeleteCustomRule = async (id) => {
    const res = await fetch(`${API_BASE}/custom-rules/${id}`, {
      method: 'DELETE'
    });
    const data = await res.json();
    if (!data.success) {
      throw new Error(data.error || 'Failed to delete custom rule');
    }
    await Promise.all([
      fetchCustomRules(),
      fetchLogs()
    ]);
  };

  // Handle Clear Logs
  const handleClearLogs = async () => {
    const res = await fetch(`${API_BASE}/logs/clear`, {
      method: 'POST'
    });
    const data = await res.json();
    if (!data.success) {
      throw new Error(data.error || 'Failed to clear logs');
    }
    await fetchLogs();
  };

  // Tab router
  const renderTabContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <Dashboard 
            status={status}
            stats={stats}
            connectionHistory={connectionHistory}
            setActiveTab={setActiveTab}
            toggleTelemetry={async (key, val) => {
              const current = status.telemetry || {};
              const currentToggles = {};
              Object.keys(current).forEach(k => {
                currentToggles[k] = k === key ? val : current[k].enabled;
              });
              await handleToggleTelemetry(currentToggles);
            }}
          />
        );
      case 'cutoff':
        return (
          <Cutoff 
            rules={rules}
            onRuleChange={handleRuleChange}
          />
        );
      case 'connections':
        return (
          <Connections 
            rules={rules}
            connections={connections}
            loading={loading}
            onRuleChange={handleRuleChange}
            refreshConnections={() => fetchConnections(false)}
          />
        );
      case 'rules':
        return (
          <AppRules 
            rules={rules}
            loading={loading}
            onRuleChange={handleRuleChange}
          />
        );
      case 'telemetry':
        return (
          <Telemetry 
            status={status}
            blocklist={blocklist}
            loading={loading}
            onToggle={handleToggleTelemetry}
          />
        );
      case 'custom':
        return (
          <CustomRules 
            customRules={customRules}
            loading={loading}
            onAddRule={handleAddCustomRule}
            onDeleteRule={handleDeleteCustomRule}
          />
        );
      case 'logs':
        return (
          <SecurityLogs 
            logs={logs}
            loading={loading}
            onClearLogs={handleClearLogs}
            refreshLogs={fetchLogs}
          />
        );
      default:
        return <div>Tab not found</div>;
    }
  };

  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: <Shield size={18} /> },
    { id: 'cutoff', label: 'Internet Cut-off', icon: <Globe size={18} /> },
    { id: 'connections', label: 'Active Connections', icon: <Activity size={18} /> },
    { id: 'rules', label: 'Application Rules', icon: <Ban size={18} /> },
    { id: 'telemetry', label: 'Telemetry Guard', icon: <EyeOff size={18} /> },
    { id: 'custom', label: 'Custom Rules', icon: <Network size={18} /> },
    { id: 'logs', label: 'Security Logs', icon: <FileText size={18} /> }
  ];

  return (
    <div style={{ display: 'flex', height: '100vh', width: '100vw', overflow: 'hidden' }}>
      
      {/* Sidebar Navigation */}
      <aside 
        style={{ 
          width: sidebarOpen ? '260px' : '0px', 
          background: 'var(--bg-secondary)', 
          borderRight: '1px solid var(--border-color)',
          display: 'flex', 
          flexDirection: 'column', 
          transition: 'width var(--transition-normal)',
          overflow: 'hidden',
          zIndex: 100,
          position: 'relative'
        }}
      >
        {/* Sidebar Header */}
        <div style={{ padding: '24px 20px', display: 'flex', alignItems: 'center', gap: '12px', borderBottom: '1px solid var(--border-color)' }}>
          <div style={{ background: 'var(--color-primary-glow)', border: '1px solid var(--color-primary)', borderRadius: '10px', padding: '6px' }}>
            <Shield size={20} color="var(--color-primary)" style={{ filter: 'drop-shadow(0 0 4px var(--color-primary))' }} />
          </div>
          <span style={{ fontSize: '1.25rem', fontWeight: '800', letterSpacing: '-0.03em', background: 'linear-gradient(to right, #FFF, var(--text-secondary))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            NetShield
          </span>
        </div>

        {/* Sidebar Menu */}
        <nav style={{ padding: '20px 12px', display: 'flex', flexDirection: 'column', gap: '4px', flex: '1' }}>
          {menuItems.map(item => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  width: '100%',
                  padding: '12px 16px',
                  borderRadius: '10px',
                  border: 'none',
                  background: isActive ? 'var(--color-primary-glow)' : 'transparent',
                  color: isActive ? 'var(--color-primary)' : 'var(--text-secondary)',
                  fontFamily: 'var(--font-sans)',
                  fontSize: '0.95rem',
                  fontWeight: isActive ? '600' : '500',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all var(--transition-fast)',
                  borderLeft: isActive ? '3px solid var(--color-primary)' : '3px solid transparent'
                }}
              >
                {item.icon}
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer */}
        <div style={{ padding: '16px 20px', borderTop: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: status.isAdmin ? 'var(--color-success)' : 'var(--color-warning)', boxShadow: `0 0 6px ${status.isAdmin ? 'var(--color-success)' : 'var(--color-warning)'}` }}></div>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: '500' }}>
              {status.isAdmin ? 'SECURE CONTEXT' : 'UAC REQUIRED'}
            </span>
          </div>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>NetShield Engine v1.0.0</span>
        </div>
      </aside>

      {/* Main Content Area */}
      <main style={{ flex: '1', display: 'flex', flexDirection: 'column', background: 'transparent', height: '100%', overflow: 'hidden' }}>
        
        {/* App Header */}
        <header style={{ height: '64px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 24px', background: 'rgba(13, 19, 36, 0.4)', backdropFilter: 'blur(10px)', zIndex: 90 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <button 
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="btn btn-secondary"
              style={{ padding: '8px', border: 'none', background: 'transparent' }}
            >
              <Menu size={20} />
            </button>
            <h2 style={{ fontSize: '1.2rem', fontWeight: '700', textTransform: 'capitalize' }}>
              {activeTab === 'custom' ? 'Custom Rules Editor' : activeTab === 'telemetry' ? 'Telemetry Guard' : activeTab === 'cutoff' ? 'Internet Cut-off' : activeTab}
            </h2>
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              Server: <code style={{ fontFamily: 'var(--font-mono)', background: 'rgba(255,255,255,0.06)', padding: '2px 6px', borderRadius: '4px' }}>127.0.0.1:3010</code>
            </span>
            <div style={{ width: '1px', height: '18px', background: 'var(--border-color)' }}></div>
            {status.isAdmin ? (
              <span className="badge badge-success" style={{ fontSize: '0.75rem' }}><CheckCircle size={12} /> Protected</span>
            ) : (
              <span className="badge badge-warning" style={{ fontSize: '0.75rem' }}><AlertTriangle size={12} /> Standard</span>
            )}
          </div>
        </header>

        {/* Third-Party Firewall Warning Banner */}
        {status.thirdPartyFirewall && (
          <div 
            style={{ 
              background: 'rgba(239, 68, 68, 0.1)', 
              borderBottom: '1px solid rgba(239, 68, 68, 0.2)',
              padding: '12px 24px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <AlertTriangle size={18} color="#EF4444" style={{ filter: 'drop-shadow(0 0 4px rgba(239,68,68,0.5))' }} />
              <span style={{ fontSize: '0.9rem', color: '#FCA5A5', fontWeight: '500' }}>
                <strong>Antivirus Conflict:</strong> <code>{status.thirdPartyFirewall}</code> is active. Its kernel-level driver will bypass Windows Defender Firewall, rendering NetShield's app blocker ineffective.
              </span>
            </div>
            <button 
              onClick={() => setShowFwModal(true)}
              style={{
                background: 'rgba(239, 68, 68, 0.2)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                borderRadius: '6px',
                color: '#FFF',
                padding: '4px 12px',
                fontSize: '0.8rem',
                fontWeight: '600',
                cursor: 'pointer',
                transition: 'background var(--transition-fast)'
              }}
              onMouseEnter={(e) => e.target.style.background = 'rgba(239, 68, 68, 0.35)'}
              onMouseLeave={(e) => e.target.style.background = 'rgba(239, 68, 68, 0.2)'}
            >
              How to Resolve
            </button>
          </div>
        )}

        {/* Content Container */}
        <div style={{ flex: '1', padding: '24px', overflowY: 'hidden', height: 'calc(100vh - 64px)' }}>
          {renderTabContent()}
        </div>

      </main>

      {/* Third-Party Firewall Resolution Modal */}
      {showFwModal && (
        <div 
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '20px'
          }}
          onClick={() => setShowFwModal(false)}
        >
          <div 
            style={{
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '550px',
              padding: '24px',
              position: 'relative',
              boxShadow: '0 20px 40px rgba(0,0,0,0.5)',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <AlertTriangle size={22} color="#EF4444" style={{ filter: 'drop-shadow(0 0 6px rgba(239,68,68,0.4))' }} />
                <h3 style={{ fontSize: '1.25rem', fontWeight: '700', margin: 0, color: 'var(--text-main)' }}>Resolving {status.thirdPartyFirewall} Conflict</h3>
              </div>
              <button 
                onClick={() => setShowFwModal(false)}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '4px' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: '1.5' }}>
              <p>
                When a third-party security suite like <strong>{status.thirdPartyFirewall}</strong> is installed, it registers its own low-level network filtering driver in the Windows kernel.
              </p>
              <p>
                Even if you turn off the firewall or protection inside the antivirus dashboard, its kernel driver remains active in memory. This driver intercepts network packets at a lower level, completely bypassing Windows Defender Firewall rules (which NetShield uses to block apps).
              </p>
              
              <div style={{ borderLeft: '3px solid var(--color-primary)', paddingLeft: '14px', margin: '8px 0', background: 'rgba(255,255,255,0.02)', padding: '12px 14px', borderRadius: '0 8px 8px 0' }}>
                <h4 style={{ margin: '0 0 8px 0', color: 'var(--text-main)', fontSize: '0.92rem', fontWeight: '600' }}>To enforce internet cut-off, you have three options:</h4>
                <ol style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <li>
                    <strong>Configure {status.thirdPartyFirewall}'s Application Rules directly:</strong>
                    <br />
                    Open {status.thirdPartyFirewall} &rarr; Go to <strong>Firewall / Application Control</strong> &rarr; Manually add a block rule for <code>brave.exe</code>.
                  </li>
                  <li>
                    <strong>Disable the {status.thirdPartyFirewall} network adapter filter:</strong>
                    <br />
                    Go to Windows Network Connections &rarr; Right-click your active Wi-Fi/Ethernet adapter &rarr; Properties &rarr; Uncheck the <strong>{status.thirdPartyFirewall} Network Filter Driver</strong> item and click OK.
                  </li>
                  <li>
                    <strong>Uninstall {status.thirdPartyFirewall}:</strong>
                    <br />
                    If you want NetShield to be your primary local firewall manager, uninstall {status.thirdPartyFirewall}. Windows Defender Firewall will automatically re-enable, and NetShield's toggles will work instantly.
                  </li>
                </ol>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '10px' }}>
              <button 
                className="btn btn-primary" 
                onClick={() => setShowFwModal(false)}
                style={{ padding: '8px 20px', borderRadius: '8px', cursor: 'pointer', border: 'none', background: 'var(--color-primary)', color: '#000', fontWeight: '600' }}
              >
                Understood
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
