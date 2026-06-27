import React, { useState } from 'react';
import { EyeOff, ShieldAlert, ShieldCheck, ChevronDown, ChevronUp, AlertCircle, RefreshCw, FileText } from 'lucide-react';

export default function Telemetry({ status, onToggle, loading, blocklist = {} }) {
  const [expandedCategory, setExpandedCategory] = useState(null);
  const [applyLoading, setApplyLoading] = useState(false);

  const telemetryCategories = status.telemetry || {};
  
  // Custom display metadata
  const categoryMetadata = {
    windows_core: {
      title: 'Windows Core Telemetry',
      description: 'Diagnostic tracking (DiagTrack), SQM, Watson crash reports, and system telemetry. Critical for preventing Windows from leaking usage logs.',
      badge: 'Highly Recommended'
    },
    windows_extra: {
      title: 'Feedback & Diagnostics',
      description: 'Windows feedback hub, survey collection, Bing telemetry, and additional diagnostics. Prevents secondary reporting and optional telemetry leaks.',
      badge: 'Recommended'
    },
    office_teams: {
      title: 'Office & Teams Telemetry',
      description: 'Usage tracking, diagnostic logs, and telemetry reporting built into Microsoft Office, Microsoft 365, and Microsoft Teams.',
      badge: 'Recommended'
    },
    ad_networks: {
      title: 'Advertising & Trackers',
      description: 'Common Microsoft advertising endpoints, MSN tracker networks, and general tracking domains. Helps block built-in Windows ads.',
      badge: 'Optional'
    }
  };

  const handleToggleCategory = (key) => {
    const currentStatus = { ...telemetryCategories };
    const targetState = !currentStatus[key].enabled;
    
    // Create new state map
    const newState = {};
    Object.keys(currentStatus).forEach(k => {
      newState[k] = k === key ? targetState : currentStatus[k].enabled;
    });
    
    onToggle(newState);
  };

  const handleToggleAll = async (enable) => {
    const newState = {};
    Object.keys(telemetryCategories).forEach(key => {
      newState[key] = enable;
    });
    onToggle(newState);
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px', height: '100%', overflowY: 'auto', paddingRight: '4px' }}>
      
      {/* Overview Card */}
      <div className="glass-card" style={{ padding: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '20px' }}>
        <div style={{ flex: '1', minWidth: '300px' }}>
          <h2 style={{ fontSize: '1.4rem', fontWeight: '700', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <EyeOff size={22} color="var(--color-purple)" /> Telemetry Shield Controls
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: '1.5' }}>
            Prevent your computer from leaking analytics and diagnostic data. 
            NetShield redirects known telemetry domains to <code style={{ fontFamily: 'var(--font-mono)', background: 'rgba(255,255,255,0.06)', padding: '2px 4px', borderRadius: '4px' }}>0.0.0.0</code> locally. 
            This operates instantly at the system's DNS resolver level with zero performance overhead.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexShrink: 0 }}>
          <button 
            onClick={() => handleToggleAll(true)} 
            disabled={loading}
            className="btn btn-primary"
            style={{ background: 'var(--color-purple)', color: '#FFFFFF', fontSize: '0.88rem' }}
          >
            Block All Telemetry
          </button>
          <button 
            onClick={() => handleToggleAll(false)} 
            disabled={loading}
            className="btn btn-secondary"
            style={{ fontSize: '0.88rem' }}
          >
            Restore Defaults
          </button>
        </div>
      </div>

      {/* Grid: Toggles & Explanations */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '16px' }}>
        
        {Object.keys(telemetryCategories).map(key => {
          const cat = telemetryCategories[key];
          const meta = categoryMetadata[key] || { title: key, description: '', badge: '' };
          const isExpanded = expandedCategory === key;
          const domains = blocklist[key] || [];

          return (
            <div 
              key={key} 
              className="glass-card" 
              style={{ 
                padding: '20px', 
                borderLeftWidth: '4px', 
                borderLeftColor: cat.enabled ? 'var(--color-purple)' : 'var(--border-color)',
                display: 'flex', 
                flexDirection: 'column', 
                gap: '12px' 
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '20px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: '1' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: '600' }}>{meta.title}</h3>
                    <span className="badge badge-info" style={{ fontSize: '0.7rem', padding: '2px 8px', background: 'rgba(99, 102, 241, 0.1)', color: '#A5B4FC', borderColor: 'rgba(99, 102, 241, 0.2)' }}>
                      {meta.badge}
                    </span>
                    {cat.enabled ? (
                      <span className="badge badge-danger" style={{ fontSize: '0.7rem', padding: '2px 8px' }}>
                        Shield Active
                      </span>
                    ) : (
                      <span className="badge badge-muted" style={{ fontSize: '0.7rem', padding: '2px 8px' }}>
                        Unsecured
                      </span>
                    )}
                  </div>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', lineHeight: '1.4', maxWidth: '850px' }}>
                    {meta.description}
                  </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  {/* Expand/Collapse Button */}
                  <button 
                    onClick={() => setExpandedCategory(isExpanded ? null : key)}
                    className="btn btn-secondary"
                    style={{ padding: '8px', border: 'none', background: 'transparent' }}
                    title="View blocked domains"
                  >
                    {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </button>

                  {/* Toggle Switch */}
                  <label className="switch">
                    <input 
                      type="checkbox" 
                      checked={cat.enabled} 
                      onChange={() => handleToggleCategory(key)}
                      disabled={loading}
                    />
                    <span className="slider slider-success"></span>
                  </label>
                </div>
              </div>

              {/* Expanded Domains list */}
              {isExpanded && (
                <div style={{ 
                  marginTop: '8px', 
                  background: 'rgba(9, 14, 28, 0.5)', 
                  border: '1px solid var(--border-color)', 
                  borderRadius: '10px', 
                  padding: '16px',
                  animation: 'fadeIn var(--transition-fast)'
                }}>
                  <h4 style={{ fontSize: '0.85rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <FileText size={14} /> Audit Log - Blocked Domain Targets ({cat.count || 0})
                  </h4>
                  
                  <div style={{ 
                    display: 'grid', 
                    gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', 
                    gap: '8px', 
                    maxHeight: '180px', 
                    overflowY: 'auto',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.8rem',
                    color: 'var(--text-muted)',
                    paddingRight: '6px'
                  }}>
                    {domains.length > 0 ? (
                      domains.map((domain, i) => (
                        <div key={domain} style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(255,255,255,0.01)', padding: '4px 8px', borderRadius: '4px', border: '1px solid rgba(255,255,255,0.02)' }}>
                          <span style={{ color: 'var(--color-danger)', fontWeight: '600' }}>0.0.0.0</span>
                          <span style={{ color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{domain}</span>
                        </div>
                      ))
                    ) : (
                      <span style={{ fontStyle: 'italic' }}>No domains registered in this category blocklist.</span>
                    )}
                  </div>
                </div>
              )}

            </div>
          );
        })}

      </div>

      {/* Warning/Education Info */}
      <div className="glass-card" style={{ padding: '20px', background: 'rgba(99,102,241,0.03)', borderColor: 'rgba(99,102,241,0.15)', display: 'flex', gap: '16px' }}>
        <AlertCircle color="var(--color-purple)" size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
        <div>
          <h4 style={{ fontSize: '0.95rem', fontWeight: '600', color: 'var(--color-purple)', marginBottom: '4px' }}>Technical Architecture Note</h4>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
            NetShield modifies your local hosts file with a dedicated block section. This is fully transparent and does not intercept, redirect, or inspect your actual network traffic. 
            All other web traffic remains entirely uncompromised. Because this relies on your local hosts resolution, it acts immediately at the system layer and protects all applications (browsers, store apps, background services) from sending telemetry to these addresses.
          </p>
        </div>
      </div>

    </div>
  );
}
