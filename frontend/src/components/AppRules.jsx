import React, { useState } from 'react';
import { Search, Plus, Ban, Check, Trash2, FolderOpen, ShieldAlert, ShieldCheck, AlertCircle } from 'lucide-react';

export default function AppRules({ rules, onRuleChange, loading }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [newAppName, setNewAppName] = useState('');
  const [newAppPath, setNewAppPath] = useState('');
  const [newAppAction, setNewAppAction] = useState('block');
  const [addLoading, setAddLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState({});

  // Handle adding a manual rule
  const handleAddRule = async (e) => {
    e.preventDefault();
    if (!newAppName.trim() || !newAppPath.trim()) {
      alert('Please fill in both the Application Name and the Executable Path.');
      return;
    }

    setAddLoading(true);
    try {
      await onRuleChange(newAppPath.trim(), newAppName.trim(), newAppAction);
      setNewAppName('');
      setNewAppPath('');
      alert(`Firewall rule successfully created for ${newAppName}!`);
    } catch (err) {
      alert(err.message);
    } finally {
      setAddLoading(false);
    }
  };

  // Handle rule actions (block / allow / reset)
  const handleAction = async (path, name, action) => {
    const actionKey = `${path}-${action}`;
    setActionLoading(prev => ({ ...prev, [actionKey]: true }));
    try {
      await onRuleChange(path, name, action);
    } catch (err) {
      alert(err.message);
    } finally {
      setActionLoading(prev => ({ ...prev, [actionKey]: false }));
    }
  };

  // Filter rules
  const filteredRules = rules.filter(rule => {
    const searchLower = searchTerm.toLowerCase();
    return (
      (rule.displayName && rule.displayName.toLowerCase().includes(searchLower)) ||
      (rule.program && rule.program.toLowerCase().includes(searchLower)) ||
      (rule.hash && rule.hash.includes(searchLower))
    );
  });

  return (
    <div className="animate-fade-in" style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '24px', height: '100%', overflowY: 'auto', paddingRight: '4px' }}>
      
      {/* Upper Grid: Add Rule and Helper Info */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '20px' }}>
        
        {/* Add Manual Rule Form */}
        <div className="glass-card" style={{ padding: '24px' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: '600', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Plus size={18} color="var(--color-primary)" /> Proactive App Rule Editor
          </h3>
          
          <form onSubmit={handleAddRule} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Application Name</label>
              <input 
                type="text" 
                placeholder="e.g. Chrome, Discord, Steam..." 
                value={newAppName}
                onChange={(e) => setNewAppName(e.target.value)}
                required
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Full Executable Path (.exe)</label>
              <input 
                type="text" 
                placeholder="e.g. C:\Program Files\Google\Chrome\Application\chrome.exe" 
                value={newAppPath}
                onChange={(e) => setNewAppPath(e.target.value)}
                required
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>Policy:</span>
                
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '0.88rem' }}>
                  <input 
                    type="radio" 
                    name="appAction" 
                    value="block"
                    checked={newAppAction === 'block'}
                    onChange={() => setNewAppAction('block')}
                  />
                  <span style={{ color: 'var(--color-danger)', fontWeight: '500' }}>Block</span>
                </label>
                
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '0.88rem' }}>
                  <input 
                    type="radio" 
                    name="appAction" 
                    value="allow"
                    checked={newAppAction === 'allow'}
                    onChange={() => setNewAppAction('allow')}
                  />
                  <span style={{ color: 'var(--color-success)', fontWeight: '500' }}>Allow</span>
                </label>
              </div>

              <button 
                type="submit" 
                disabled={addLoading}
                className="btn btn-primary"
                style={{ padding: '8px 16px', fontSize: '0.9rem' }}
              >
                {addLoading ? 'Adding Rule...' : 'Create Firewall Rule'}
              </button>
            </div>
          </form>
        </div>

        {/* Tip / Reference Card */}
        <div className="glass-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <h3 style={{ fontSize: '1.1rem', fontWeight: '600', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <AlertCircle size={18} color="var(--color-primary)" /> Executable Path Guide
            </h3>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: '1.5', marginBottom: '12px' }}>
              To block or allow network access, Windows Defender Firewall needs the exact path of the app's primary executable. Common locations include:
            </p>
            <ul style={{ fontSize: '0.82rem', color: 'var(--text-muted)', paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <li><strong>Program Files:</strong> <code style={{ fontFamily: 'var(--font-mono)' }}>C:\Program Files\...</code></li>
              <li><strong>Program Files (x86):</strong> <code style={{ fontFamily: 'var(--font-mono)' }}>C:\Program Files (x86)\...</code></li>
              <li><strong>User AppData:</strong> <code style={{ fontFamily: 'var(--font-mono)' }}>C:\Users\&lt;username&gt;\AppData\Local\...</code></li>
            </ul>
          </div>
          <div style={{ background: 'rgba(8,179,213,0.05)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '10px 14px', fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '12px' }}>
            💡 <strong>Pro Tip:</strong> Right-click on any application shortcut on your desktop, select <em>"Open file location"</em> to find the exact path to the executable.
          </div>
        </div>

      </div>

      {/* Lower Section: Rule List */}
      <div className="glass-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px' }}>
          <h3 style={{ fontSize: '1.2rem', fontWeight: '600' }}>Configured Application Policies ({filteredRules.length})</h3>
          
          {/* Search Box */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(9, 14, 28, 0.6)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '2px 12px', width: '300px' }}>
            <Search size={14} color="var(--text-secondary)" />
            <input 
              type="text" 
              placeholder="Search active rules..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ border: 'none', background: 'transparent', width: '100%', padding: '6px 0', fontSize: '0.88rem' }}
            />
          </div>
        </div>

        {/* Rules Table */}
        <div className="table-container">
          {rules.length === 0 ? (
            <div style={{ padding: '30px', textAlign: 'center', color: 'var(--text-secondary)' }}>
              No application rules have been configured yet. Active rules created here will display in this list.
            </div>
          ) : filteredRules.length === 0 ? (
            <div style={{ padding: '30px', textAlign: 'center', color: 'var(--text-secondary)' }}>
              No rules matched your search.
            </div>
          ) : (
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Application Name</th>
                  <th>Target Executable Path</th>
                  <th style={{ width: '120px' }}>Status</th>
                  <th style={{ width: '220px', textAlign: 'center' }}>Change Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredRules.map((rule) => {
                  const isBlocked = rule.action.toLowerCase() === 'block';
                  const isAllowed = rule.action.toLowerCase() === 'allow';
                  const targetPath = rule.program || rule.path || '';

                  return (
                    <tr key={rule.hash || targetPath}>
                      {/* Name */}
                      <td>
                        <strong style={{ fontSize: '0.95rem' }}>{rule.displayName}</strong>
                      </td>
                      
                      {/* Path */}
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                        <span title={targetPath} style={{ wordBreak: 'break-all' }}>{targetPath}</span>
                      </td>

                      {/* Status */}
                      <td>
                        {isBlocked ? (
                          <span className="badge badge-danger"><ShieldAlert size={12} /> Blocked</span>
                        ) : isAllowed ? (
                          <span className="badge badge-success"><ShieldCheck size={12} /> Allowed</span>
                        ) : (
                          <span className="badge badge-muted">Undefined</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td>
                        <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                          {/* Toggle to Block */}
                          {!isBlocked && (
                            <button
                              onClick={() => handleAction(targetPath, rule.displayName, 'block')}
                              disabled={actionLoading[`${targetPath}-block`]}
                              className="btn btn-danger"
                              style={{ padding: '6px 10px', fontSize: '0.78rem', borderRadius: '6px' }}
                            >
                              <Ban size={12} /> Block
                            </button>
                          )}

                          {/* Toggle to Allow */}
                          {!isAllowed && (
                            <button
                              onClick={() => handleAction(targetPath, rule.displayName, 'allow')}
                              disabled={actionLoading[`${targetPath}-allow`]}
                              className="btn btn-success"
                              style={{ padding: '6px 10px', fontSize: '0.78rem', borderRadius: '6px' }}
                            >
                              <Check size={12} /> Allow
                            </button>
                          )}

                          {/* Delete / Reset Rule */}
                          <button
                            onClick={() => handleAction(targetPath, rule.displayName, 'reset')}
                            disabled={actionLoading[`${targetPath}-reset`]}
                            className="btn btn-secondary"
                            style={{ padding: '6px 10px', fontSize: '0.78rem', borderRadius: '6px' }}
                          >
                            <Trash2 size={12} /> Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
