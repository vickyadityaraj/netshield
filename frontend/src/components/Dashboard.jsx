import React, { useState, useEffect } from 'react';
import { Shield, Activity, Ban, EyeOff, Terminal, Clock, Cpu, Server, CheckCircle, AlertTriangle } from 'lucide-react';

export default function Dashboard({ status, stats, connectionHistory, setActiveTab, toggleTelemetry }) {
  const activeCount = stats.connectionsCount;
  const blockedRulesCount = stats.rulesCount;
  
  // Calculate telemetry blocked ratio
  const telemetryCategories = status.telemetry || {};
  let totalTelemetryDomains = 0;
  let blockedTelemetryDomains = 0;
  
  Object.values(telemetryCategories).forEach(cat => {
    totalTelemetryDomains += cat.count || 0;
    if (cat.enabled) {
      blockedTelemetryDomains += cat.count || 0;
    }
  });
  
  const telemetryPercent = totalTelemetryDomains > 0 
    ? Math.round((blockedTelemetryDomains / totalTelemetryDomains) * 100) 
    : 0;

  // Custom SVG Sparkline Generator
  const renderSparkline = () => {
    const history = connectionHistory && connectionHistory.length > 0 ? connectionHistory : [0];
    const width = 500;
    const height = 80;
    const padding = 10;
    
    if (history.length < 2) {
      return (
        <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
          <line x1="0" y1={height/2} x2={width} y2={height/2} stroke="rgba(255,255,255,0.1)" strokeWidth="2" strokeDasharray="5,5" />
        </svg>
      );
    }
    
    const max = Math.max(...history);
    const min = Math.min(...history);
    const range = max - min || 1;
    
    // Generate points
    const points = history.map((val, idx) => {
      const x = (idx / (history.length - 1)) * (width - padding * 2) + padding;
      const y = height - ((val - min) / range) * (height - padding * 2) - padding;
      return { x, y };
    });
    
    // Path string for stroke
    const dStroke = `M ${points.map(p => `${p.x},${p.y}`).join(' L ')}`;
    
    // Path string for filled area
    const dFill = `${dStroke} L ${points[points.length - 1].x},${height} L ${points[0].x},${height} Z`;
    
    return (
      <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} style={{ overflow: 'visible' }}>
        <defs>
          <linearGradient id="sparklineGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.25" />
            <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0.00" />
          </linearGradient>
        </defs>
        
        {/* Grid lines */}
        <line x1="0" y1={padding} x2={width} y2={padding} stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
        <line x1="0" y1={height/2} x2={width} y2={height/2} stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
        <line x1="0" y1={height - padding} x2={width} y2={height - padding} stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
        
        {/* Faded Fill */}
        <path d={dFill} fill="url(#sparklineGrad)" />
        
        {/* Stroke Line */}
        <path d={dStroke} fill="none" stroke="var(--color-primary)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" 
              style={{ filter: 'drop-shadow(0px 2px 6px rgba(8, 179, 213, 0.4))' }} />
              
        {/* Pulse dot at last coordinate */}
        {points.length > 0 && (
          <circle cx={points[points.length - 1].x} cy={points[points.length - 1].y} r="4" fill="var(--color-primary)" 
                  className="glow-active" style={{ filter: 'drop-shadow(0 0 6px var(--color-primary))' }} />
        )}
      </svg>
    );
  };

  // Format uptime
  const formatUptime = (seconds) => {
    if (!seconds) return '0s';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    
    const parts = [];
    if (hrs > 0) parts.push(`${hrs}h`);
    if (mins > 0) parts.push(`${mins}m`);
    parts.push(`${secs}s`);
    return parts.join(' ');
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px', height: '100%', overflowY: 'auto', paddingRight: '4px' }}>
      
      {/* Hero Welcome / Status */}
      <div className="glass-card" style={{ padding: '28px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '20px', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', top: '-50px', right: '-50px', width: '150px', height: '150px', background: 'radial-gradient(circle, var(--color-primary-glow) 0%, transparent 70%)', pointerEvents: 'none' }}></div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <div style={{ 
            background: status.isAdmin ? 'var(--color-success-glow)' : 'var(--color-primary-glow)', 
            border: `1px solid ${status.isAdmin ? 'var(--color-success)' : 'var(--color-primary)'}`, 
            borderRadius: '16px', 
            padding: '16px',
            boxShadow: `0 0 20px ${status.isAdmin ? 'rgba(16, 185, 129, 0.2)' : 'rgba(8, 179, 213, 0.2)'}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <Shield size={36} color={status.isAdmin ? 'var(--color-success)' : 'var(--color-primary)'} />
          </div>
          <div>
            <h1 style={{ fontSize: '1.8rem', fontWeight: '700', letterSpacing: '-0.02em', marginBottom: '6px' }}>NetShield Firewall</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
              Your Windows network filter is <span style={{ color: 'var(--color-success)', fontWeight: '600' }}>ONLINE</span> and active.
            </p>
          </div>
        </div>
        
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px' }}>
          {status.isAdmin ? (
            <span className="badge badge-success" style={{ padding: '6px 12px', fontSize: '0.85rem' }}>
              <CheckCircle size={14} /> Administrator Access
            </span>
          ) : (
            <span className="badge badge-warning" style={{ padding: '6px 12px', fontSize: '0.85rem', animation: 'pulse-glow 2s infinite' }}>
              <AlertTriangle size={14} /> Standard User Mode
            </span>
          )}
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Bound strictly to 127.0.0.1</span>
        </div>
      </div>

      {/* Standard User Alert Banner */}
      {!status.isAdmin && (
        <div className="glass-card" style={{ 
          background: 'rgba(245, 158, 11, 0.05)', 
          borderColor: 'rgba(245, 158, 11, 0.2)', 
          padding: '16px 20px', 
          display: 'flex', 
          alignItems: 'center', 
          gap: '16px',
          borderRadius: '12px'
        }}>
          <AlertTriangle color="var(--color-warning)" size={20} style={{ flexShrink: 0 }} />
          <div style={{ fontSize: '0.9rem', color: 'var(--text-primary)', lineHeight: '1.4' }}>
            <strong style={{ color: 'var(--color-warning)' }}>UAC Elevation Enabled:</strong> You are running NetShield as a standard user. 
            Modifying firewall rules or applying telemetry blocks will prompt a Windows User Account Control (UAC) dialog. 
            To run seamlessly without prompts, restart your terminal or launch NetShield's <code style={{ fontFamily: 'var(--font-mono)', background: 'rgba(255,255,255,0.06)', padding: '2px 4px', borderRadius: '4px' }}>run.bat</code> as an <strong>Administrator</strong>.
          </div>
        </div>
      )}

      {/* Main Stats Cards Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
        
        {/* Active Connections */}
        <div className="glass-card" style={{ padding: '24px', cursor: 'pointer' }} onClick={() => setActiveTab('connections')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
            <div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Active Connections</p>
              <h2 style={{ fontSize: '2.5rem', fontWeight: '800', marginTop: '4px', fontFamily: 'var(--font-sans)', display: 'flex', alignItems: 'baseline', gap: '6px' }}>
                {activeCount}
                <span style={{ fontSize: '1rem', color: 'var(--color-success)', fontWeight: '600' }}>live</span>
              </h2>
            </div>
            <div style={{ background: 'var(--color-primary-glow)', borderRadius: '12px', padding: '10px' }}>
              <Activity size={22} color="var(--color-primary)" />
            </div>
          </div>
          
          <div style={{ marginTop: '10px' }}>
            {renderSparkline()}
          </div>
          
          <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginTop: '12px', textAlign: 'right' }}>
            Real-time TCP/UDP traffic tracking
          </p>
        </div>

        {/* Blocked Applications */}
        <div className="glass-card" style={{ padding: '24px', cursor: 'pointer' }} onClick={() => setActiveTab('rules')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
            <div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Firewall Rules</p>
              <h2 style={{ fontSize: '2.5rem', fontWeight: '800', marginTop: '4px' }}>
                {blockedRulesCount}
                <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)', fontWeight: '500', marginLeft: '8px' }}>apps configured</span>
              </h2>
            </div>
            <div style={{ background: 'var(--color-danger-glow)', borderRadius: '12px', padding: '10px' }}>
              <Ban size={22} color="var(--color-danger)" />
            </div>
          </div>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid var(--border-color)', paddingTop: '16px', marginTop: '38px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Blocked applications</span>
              <span style={{ fontWeight: '600', color: 'var(--color-danger)' }}>
                {stats.blockedCount || 0}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Explicitly allowed</span>
              <span style={{ fontWeight: '600', color: 'var(--color-success)' }}>
                {stats.allowedCount || 0}
              </span>
            </div>
          </div>
        </div>

        {/* Telemetry Shield */}
        <div className="glass-card" style={{ padding: '24px', cursor: 'pointer' }} onClick={() => setActiveTab('telemetry')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
            <div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Telemetry Shield</p>
              <h2 style={{ fontSize: '2.5rem', fontWeight: '800', marginTop: '4px' }}>
                {telemetryPercent}%
                <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)', fontWeight: '500', marginLeft: '8px' }}>secured</span>
              </h2>
            </div>
            <div style={{ background: 'var(--color-purple-glow)', borderRadius: '12px', padding: '10px' }}>
              <EyeOff size={22} color="var(--color-purple)" />
            </div>
          </div>

          {/* Custom circular/progress bar */}
          <div style={{ width: '100%', background: 'rgba(255,255,255,0.05)', height: '8px', borderRadius: '4px', overflow: 'hidden', margin: '20px 0' }}>
            <div style={{ width: `${telemetryPercent}%`, background: 'var(--color-purple)', height: '100%', borderRadius: '4px', transition: 'width 0.5s ease', boxShadow: '0 0 8px rgba(99, 102, 241, 0.6)' }}></div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '26px' }}>
            <span>{blockedTelemetryDomains} of {totalTelemetryDomains} domains blocked</span>
            <span style={{ color: 'var(--color-purple)', fontWeight: '600' }}>Hosts Protection</span>
          </div>
        </div>
      </div>

      {/* System Details & Quick Actions */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '20px' }}>
        
        {/* System Info */}
        <div className="glass-card" style={{ padding: '24px' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: '600', marginBottom: '18px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Server size={18} color="var(--color-primary)" /> System Diagnostics
          </h3>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div style={{ background: 'rgba(9,14,28,0.4)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <Clock size={18} color="var(--text-secondary)" />
              <div>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Core Uptime</p>
                <p style={{ fontSize: '0.92rem', fontWeight: '600', fontFamily: 'var(--font-mono)' }}>{formatUptime(status.uptime)}</p>
              </div>
            </div>
            
            <div style={{ background: 'rgba(9,14,28,0.4)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <Cpu size={18} color="var(--text-secondary)" />
              <div>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>OS Architecture</p>
                <p style={{ fontSize: '0.92rem', fontWeight: '600', fontFamily: 'var(--font-mono)' }}>{status.platform} ({status.arch})</p>
              </div>
            </div>

            <div style={{ background: 'rgba(9,14,28,0.4)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <Terminal size={18} color="var(--text-secondary)" />
              <div>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Service Port</p>
                <p style={{ fontSize: '0.92rem', fontWeight: '600', fontFamily: 'var(--font-mono)' }}>3010 (Local-Only)</p>
              </div>
            </div>

            <div style={{ background: 'rgba(9,14,28,0.4)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <Shield size={18} color="var(--text-secondary)" />
              <div>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Firewall Provider</p>
                <p style={{ fontSize: '0.92rem', fontWeight: '600' }}>WFP / Defender</p>
              </div>
            </div>
          </div>
        </div>

        {/* Telemetry Quick Shield Controls */}
        <div className="glass-card" style={{ padding: '24px' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: '600', marginBottom: '18px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <EyeOff size={18} color="var(--color-purple)" /> Telemetry Quick Shield
          </h3>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {Object.keys(telemetryCategories).map(key => {
              const cat = telemetryCategories[key];
              const labels = {
                windows_core: 'Windows Core Telemetry',
                windows_extra: 'Feedback & Diagnostics',
                office_teams: 'Office & Teams Telemetry',
                ad_networks: 'Advertising & Trackers'
              };
              
              return (
                <div key={key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.02)', padding: '10px 16px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                  <div>
                    <p style={{ fontSize: '0.92rem', fontWeight: '500' }}>{labels[key] || key}</p>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Blocks {cat.count || 0} telemetry domains</p>
                  </div>
                  <label className="switch">
                    <input 
                      type="checkbox" 
                      checked={cat.enabled} 
                      onChange={(e) => toggleTelemetry(key, e.target.checked)} 
                    />
                    <span className="slider slider-success"></span>
                  </label>
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
}
