import React, { useState, useEffect, useCallback } from 'react';
import { Search, RefreshCw, Globe, HelpCircle, Activity, ShieldAlert, ShieldCheck } from 'lucide-react';

export default function Cutoff({ rules, onRuleChange }) {
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [actionLoading, setActionLoading] = useState({});

  // Fetch running applications from the backend
  const fetchRunningApps = useCallback(async (isPolling = false) => {
    if (!isPolling) setLoading(true);
    try {
      const res = await fetch('http://127.0.0.1:3010/api/processes');
      const data = await res.json();
      if (data.success) {
        // Sort alphabetically
        const sorted = (data.apps || []).sort((a, b) => a.name.localeCompare(b.name));
        setApps(sorted);
      }
    } catch (err) {
      console.error('Error fetching running apps:', err);
    } finally {
      if (!isPolling) setLoading(false);
    }
  }, []);

  // Initial fetch and polling loop
  useEffect(() => {
    fetchRunningApps();
    
    const interval = setInterval(() => {
      fetchRunningApps(true);
    }, 5000); // Poll processes every 5 seconds
    
    return () => clearInterval(interval);
  }, [fetchRunningApps]);

  // Create a map of blocked programs for instant lookup
  // We normalize paths to lowercase for matching
  const blockedPaths = new Set();
  rules.forEach(r => {
    if (r.action.toLowerCase() === 'block' && r.program) {
      blockedPaths.add(r.program.toLowerCase());
    }
  });

  // Handle toggle switch changes
  const handleToggle = async (appPath, appName, isBlocked) => {
    const actionKey = `${appPath}-toggle`;
    setActionLoading(prev => ({ ...prev, [actionKey]: true }));
    
    try {
      if (isBlocked) {
        // If currently blocked, unblock it (reset to undefined)
        await onRuleChange(appPath, appName, 'reset');
      } else {
        // If currently connected, block it
        await onRuleChange(appPath, appName, 'block');
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setActionLoading(prev => ({ ...prev, [actionKey]: false }));
    }
  };

  // Filter running apps
  const filteredApps = apps.filter(app => {
    const searchLower = searchTerm.toLowerCase();
    return (
      app.name.toLowerCase().includes(searchLower) ||
      app.path.toLowerCase().includes(searchLower) ||
      (app.description && app.description.toLowerCase().includes(searchLower))
    );
  });

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px', height: '100%', overflowY: 'hidden' }}>
      
      {/* Header Info Panel */}
      <div className="glass-card" style={{ padding: '20px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div style={{ flex: '1', minWidth: '280px' }}>
          <h2 style={{ fontSize: '1.4rem', fontWeight: '700', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Globe size={22} color="var(--color-primary)" /> Internet Cut-off Panel
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: '1.4' }}>
            Isolate any running application from the internet instantly. Flipping the switch blocks all inbound and outbound traffic for that app, causing it to assume it is offline while your computer remains connected.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {/* Search Box */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(9, 14, 28, 0.6)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '2px 12px', width: '260px' }}>
            <Search size={14} color="var(--text-secondary)" />
            <input 
              type="text" 
              placeholder="Search running apps..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ border: 'none', background: 'transparent', width: '100%', padding: '6px 0', fontSize: '0.88rem' }}
            />
          </div>

          {/* Refresh Button */}
          <button 
            onClick={() => fetchRunningApps(false)} 
            disabled={loading}
            className="btn btn-secondary"
            style={{ padding: '8px 14px', fontSize: '0.85rem' }}
          >
            <RefreshCw size={14} className={loading ? "spin-slow" : ""} style={{ animation: loading ? 'spin-slow 2s infinite linear' : 'none' }} />
          </button>
        </div>
      </div>

      {/* Grid of Apps */}
      <div style={{ flex: '1', overflowY: 'auto', paddingRight: '4px' }}>
        {loading && apps.length === 0 ? (
          <div style={{ padding: '60px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '16px', height: '100%' }}>
            <Activity size={32} color="var(--color-primary)" style={{ animation: 'spin-slow 2s infinite linear' }} />
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>Scanning running processes...</p>
          </div>
        ) : filteredApps.length === 0 ? (
          <div style={{ padding: '60px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', height: '100%' }}>
            <HelpCircle size={32} color="var(--text-muted)" />
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>No running user applications match the search term.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '16px' }}>
            {filteredApps.map((app) => {
              const isBlocked = blockedPaths.has(app.path.toLowerCase());
              const toggleKey = `${app.path}-toggle`;
              const isLoading = actionLoading[toggleKey];

              return (
                <div 
                  key={app.path} 
                  className="glass-card" 
                  style={{ 
                    padding: '20px', 
                    display: 'flex', 
                    flexDirection: 'column', 
                    justifyContent: 'space-between',
                    gap: '14px',
                    borderLeftWidth: '4px',
                    borderLeftColor: isBlocked ? 'var(--color-danger)' : 'var(--color-success)',
                    background: isBlocked ? 'rgba(244, 63, 94, 0.01)' : 'rgba(16, 185, 129, 0.01)',
                    position: 'relative'
                  }}
                >
                  {/* App Header (Name & Toggle) */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', flex: '1', minWidth: '0' }}>
                      <strong style={{ fontSize: '1.05rem', color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={app.name}>
                        {app.name}
                      </strong>
                      <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={app.description}>
                        {app.description || 'Running Application'}
                      </span>
                    </div>

                    {/* Glowing Toggle Switch */}
                    <label className="switch" style={{ flexShrink: 0, marginTop: '2px' }}>
                      <input 
                        type="checkbox" 
                        checked={isBlocked} 
                        onChange={() => handleToggle(app.path, app.name, isBlocked)}
                        disabled={isLoading}
                      />
                      <span className="slider slider-success"></span>
                    </label>
                  </div>

                  {/* App Footer (Path & Status) */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', borderTop: '1px solid var(--border-color)', paddingTop: '12px', marginTop: '4px' }}>
                    <span 
                      title={app.path} 
                      style={{ 
                        fontFamily: 'var(--font-mono)', 
                        fontSize: '0.72rem', 
                        color: 'var(--text-muted)', 
                        whiteSpace: 'nowrap', 
                        overflow: 'hidden', 
                        textOverflow: 'ellipsis', 
                        maxWidth: '180px' 
                      }}
                    >
                      {app.path}
                    </span>

                    {/* Glowing status indicator */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                      <div 
                        style={{ 
                          width: '6px', 
                          height: '6px', 
                          borderRadius: '50%', 
                          background: isBlocked ? 'var(--color-danger)' : 'var(--color-success)',
                          boxShadow: `0 0 6px ${isBlocked ? 'var(--color-danger)' : 'var(--color-success)'}`,
                          animation: isBlocked ? 'pulse-glow 2s infinite' : 'none'
                        }}
                      ></div>
                      <span 
                        style={{ 
                          fontSize: '0.78rem', 
                          fontWeight: '600', 
                          color: isBlocked ? 'var(--color-danger)' : 'var(--color-success)',
                          textTransform: 'uppercase',
                          letterSpacing: '0.02em'
                        }}
                      >
                        {isBlocked ? 'Cut Off' : 'Connected'}
                      </span>
                    </div>
                  </div>

                  {/* Action Loading overlay spinner */}
                  {isLoading && (
                    <div style={{ 
                      position: 'absolute', 
                      top: 0, 
                      left: 0, 
                      right: 0, 
                      bottom: 0, 
                      background: 'rgba(5,7,14,0.7)', 
                      borderRadius: '12px', 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'center', 
                      zIndex: 5 
                    }}>
                      <Activity size={20} color="var(--color-primary)" style={{ animation: 'spin-slow 2s infinite linear' }} />
                    </div>
                  )}

                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer Info */}
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: 'var(--text-muted)', padding: '0 4px', flexShrink: 0 }}>
        <span>Showing {filteredApps.length} of {apps.length} running user applications</span>
        <span>Secure Local App-Level Network Kill-Switch</span>
      </div>

    </div>
  );
}
