import React, { useState } from 'react';
import { Trash2, Search, Info, AlertTriangle, CheckCircle, XCircle, FileText, Filter } from 'lucide-react';

export default function SecurityLogs({ logs, onClearLogs, loading, refreshLogs }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterSeverity, setFilterSeverity] = useState('all');

  const handleClear = async () => {
    if (!confirm('Are you sure you want to permanently clear the security log? This action cannot be undone.')) return;
    try {
      await onClearLogs();
      alert('Security audit logs successfully cleared.');
    } catch (e) {
      alert(e.message);
    }
  };

  // Filter logs
  const filteredLogs = logs.filter(log => {
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch = log.message && log.message.toLowerCase().includes(searchLower) ||
                          log.type && log.type.toLowerCase().includes(searchLower);
    
    if (!matchesSearch) return false;
    
    if (filterSeverity !== 'all' && log.severity !== filterSeverity) return false;
    
    return true;
  });

  const getSeverityIcon = (severity) => {
    switch (severity) {
      case 'success':
        return <CheckCircle size={16} color="var(--color-success)" />;
      case 'warning':
        return <AlertTriangle size={16} color="var(--color-warning)" />;
      case 'error':
        return <XCircle size={16} color="var(--color-danger)" />;
      case 'info':
      default:
        return <Info size={16} color="var(--color-primary)" />;
    }
  };

  const formatTimestamp = (isoString) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
    } catch (e) {
      return isoString;
    }
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px', height: '100%' }}>
      
      {/* Search & Filter controls */}
      <div className="glass-card" style={{ padding: '18px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        
        {/* Search */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(9, 14, 28, 0.6)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '2px 12px', flex: '1', minWidth: '260px', maxWidth: '400px' }}>
          <Search size={16} color="var(--text-secondary)" />
          <input 
            type="text" 
            placeholder="Search security logs..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ border: 'none', background: 'transparent', width: '100%', padding: '8px 0' }}
          />
        </div>

        {/* Severity Filter & Clear */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Filter size={14} color="var(--text-secondary)" />
            <select 
              value={filterSeverity} 
              onChange={(e) => setFilterSeverity(e.target.value)}
              style={{ padding: '8px 12px', fontSize: '0.88rem' }}
            >
              <option value="all">All Severities</option>
              <option value="info">Info</option>
              <option value="success">Success</option>
              <option value="warning">Warning</option>
              <option value="error">Error</option>
            </select>
          </div>

          <button 
            onClick={refreshLogs} 
            disabled={loading}
            className="btn btn-secondary"
            style={{ padding: '8px 14px', fontSize: '0.85rem' }}
          >
            Refresh
          </button>

          <button 
            onClick={handleClear} 
            disabled={logs.length === 0}
            className="btn btn-danger"
            style={{ padding: '8px 14px', fontSize: '0.85rem' }}
          >
            <Trash2 size={14} /> Clear Audit Logs
          </button>
        </div>

      </div>

      {/* Logs Display */}
      <div className="glass-card" style={{ flex: '1', overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {logs.length === 0 ? (
          <div style={{ padding: '40px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', flex: '1' }}>
            <FileText size={32} color="var(--text-muted)" />
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>No security events logged yet.</p>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div style={{ padding: '40px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', flex: '1' }}>
            <FileText size={32} color="var(--text-muted)" />
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>No log entries match the selected severity or search term.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {filteredLogs.map((log) => {
              // Severity color mapping
              let leftBorder = '1px solid var(--border-color)';
              let bg = 'rgba(17, 25, 46, 0.3)';
              if (log.severity === 'success') {
                leftBorder = '3px solid var(--color-success)';
                bg = 'rgba(16, 185, 129, 0.02)';
              } else if (log.severity === 'warning') {
                leftBorder = '3px solid var(--color-warning)';
                bg = 'rgba(245, 158, 11, 0.02)';
              } else if (log.severity === 'error') {
                leftBorder = '3px solid var(--color-danger)';
                bg = 'rgba(244, 63, 94, 0.02)';
              } else if (log.severity === 'info') {
                leftBorder = '3px solid var(--color-primary)';
                bg = 'rgba(8, 179, 213, 0.02)';
              }

              return (
                <div 
                  key={log.id} 
                  style={{ 
                    background: bg,
                    border: '1px solid var(--border-color)',
                    borderLeft: leftBorder,
                    borderRadius: '8px',
                    padding: '12px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '20px',
                    transition: 'all var(--transition-fast)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: '1' }}>
                    {getSeverityIcon(log.severity)}
                    
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      <p style={{ fontSize: '0.92rem', color: 'var(--text-primary)', lineHeight: '1.4' }}>
                        {log.message}
                      </p>
                      <div style={{ display: 'flex', gap: '12px', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        <span style={{ fontFamily: 'var(--font-mono)' }}>{log.type}</span>
                        <span>•</span>
                        <span>{formatTimestamp(log.timestamp)}</span>
                      </div>
                    </div>
                  </div>

                  <span className={`badge badge-${log.severity}`} style={{ fontSize: '0.68rem', padding: '2px 8px', textTransform: 'uppercase' }}>
                    {log.severity}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

    </div>
  );
}
