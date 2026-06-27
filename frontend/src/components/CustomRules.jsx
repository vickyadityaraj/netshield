import React, { useState } from 'react';
import { Plus, Trash2, Shield, Network, ArrowRightLeft, Cpu, AlertCircle, Eye, EyeOff } from 'lucide-react';

export default function CustomRules({ customRules, onAddRule, onDeleteRule, loading }) {
  const [name, setName] = useState('');
  const [direction, setDirection] = useState('Outbound');
  const [protocol, setProtocol] = useState('Any');
  const [remoteIp, setRemoteIp] = useState('*');
  const [remotePort, setRemotePort] = useState('*');
  const [action, setAction] = useState('Block');
  const [addLoading, setAddLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState({});

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      alert('Please provide a descriptive name for the rule.');
      return;
    }

    setAddLoading(true);
    try {
      await onAddRule({
        name: name.trim(),
        direction,
        protocol,
        remoteIp: remoteIp.trim(),
        remotePort: remotePort.trim(),
        action
      });
      setName('');
      setRemoteIp('*');
      setRemotePort('*');
      alert('Custom rule successfully created in Windows Defender Firewall!');
    } catch (err) {
      alert(err.message);
    } finally {
      setAddLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this custom rule?')) return;
    
    setDeleteLoading(prev => ({ ...prev, [id]: true }));
    try {
      await onDeleteRule(id);
    } catch (err) {
      alert(err.message);
    } finally {
      setDeleteLoading(prev => ({ ...prev, [id]: false }));
    }
  };

  return (
    <div className="animate-fade-in" style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '24px', height: '100%', overflowY: 'auto', paddingRight: '4px' }}>
      
      {/* Upper Grid: Creator Form and Educational Material */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '20px' }}>
        
        {/* Creator Form */}
        <div className="glass-card" style={{ padding: '24px' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: '600', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Plus size={18} color="var(--color-purple)" /> Create Custom Firewall Rule
          </h3>
          
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Rule Name</label>
                <input 
                  type="text" 
                  placeholder="e.g. Block Printer, Allow LAN" 
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  style={{ padding: '8px 10px', fontSize: '0.88rem' }}
                />
              </div>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Rule Action</label>
                <select 
                  value={action}
                  onChange={(e) => setAction(e.target.value)}
                  style={{ padding: '8px 10px', fontSize: '0.88rem' }}
                >
                  <option value="Block">Block Connection</option>
                  <option value="Allow">Allow Connection</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Direction</label>
                <select 
                  value={direction}
                  onChange={(e) => setDirection(e.target.value)}
                  style={{ padding: '8px 10px', fontSize: '0.88rem' }}
                >
                  <option value="Outbound">Outbound (Traffic Leaving)</option>
                  <option value="Inbound">Inbound (Traffic Entering)</option>
                </select>
              </div>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Protocol</label>
                <select 
                  value={protocol}
                  onChange={(e) => setProtocol(e.target.value)}
                  style={{ padding: '8px 10px', fontSize: '0.88rem' }}
                >
                  <option value="Any">Any Protocol</option>
                  <option value="TCP">TCP</option>
                  <option value="UDP">UDP</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Remote IP / Subnet</label>
                <input 
                  type="text" 
                  value={remoteIp}
                  onChange={(e) => setRemoteIp(e.target.value)}
                  required
                  placeholder="e.g. 192.168.1.50 or 192.168.1.0/24"
                  style={{ padding: '8px 10px', fontSize: '0.88rem', fontFamily: 'var(--font-mono)' }}
                />
              </div>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Remote Port</label>
                <input 
                  type="text" 
                  value={remotePort}
                  onChange={(e) => setRemotePort(e.target.value)}
                  required
                  disabled={protocol === 'Any'}
                  placeholder={protocol === 'Any' ? 'N/A (Select TCP/UDP)' : 'e.g. 80 or 8000-8080'}
                  style={{ padding: '8px 10px', fontSize: '0.88rem', fontFamily: 'var(--font-mono)' }}
                />
              </div>
            </div>

            <button 
              type="submit" 
              disabled={addLoading}
              className="btn btn-primary"
              style={{ background: 'var(--color-purple)', color: '#FFFFFF', marginTop: '10px', padding: '10px', fontSize: '0.92rem' }}
            >
              {addLoading ? 'Creating Rule...' : 'Deploy Firewall Rule'}
            </button>
          </form>
        </div>

        {/* Info Box */}
        <div className="glass-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <h3 style={{ fontSize: '1.1rem', fontWeight: '600', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Network size={18} color="var(--color-purple)" /> Custom Rules Parameters
            </h3>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: '1.5', marginBottom: '12px' }}>
              Custom rules apply system-wide, filtering connections by network signatures regardless of which application initiates them:
            </p>
            <ul style={{ fontSize: '0.82rem', color: 'var(--text-muted)', paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <li><strong>Remote IP / Subnet:</strong> Enter <code style={{ fontFamily: 'var(--font-mono)' }}>*</code> for all destinations, a single IP (e.g. <code style={{ fontFamily: 'var(--font-mono)' }}>192.168.1.100</code>), or a CIDR subnet range (e.g. <code style={{ fontFamily: 'var(--font-mono)' }}>192.168.1.0/24</code> to cover your entire local network).</li>
              <li><strong>Remote Port:</strong> Enter <code style={{ fontFamily: 'var(--font-mono)' }}>*</code> for all ports, a single port (e.g. <code style={{ fontFamily: 'var(--font-mono)' }}>443</code>), or a range (e.g. <code style={{ fontFamily: 'var(--font-mono)' }}>8080-8090</code>). Requires choosing TCP or UDP first.</li>
            </ul>
          </div>
          <div style={{ background: 'rgba(99,102,241,0.05)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '10px 14px', fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '12px' }}>
            🔒 <strong>Security Warning:</strong> Blocking inbound connections is a key firewall best practice. Be careful when creating "Allow" rules, as they override default security block parameters.
          </div>
        </div>

      </div>

      {/* Rules Display List */}
      <div className="glass-card" style={{ padding: '24px' }}>
        <h3 style={{ fontSize: '1.2rem', fontWeight: '600', marginBottom: '16px' }}>Active Custom Network Policies ({customRules.length})</h3>
        
        <div className="table-container">
          {customRules.length === 0 ? (
            <div style={{ padding: '30px', textAlign: 'center', color: 'var(--text-secondary)' }}>
              No custom rules have been created. Rules deployed using the form above will display in this list.
            </div>
          ) : (
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Rule Name</th>
                  <th style={{ width: '100px' }}>Direction</th>
                  <th style={{ width: '90px' }}>Protocol</th>
                  <th>Remote Destination</th>
                  <th style={{ width: '100px' }}>Action</th>
                  <th style={{ width: '100px', textAlign: 'center' }}>Remove</th>
                </tr>
              </thead>
              <tbody>
                {customRules.map((rule) => {
                  const isBlock = rule.action.toLowerCase() === 'block';
                  return (
                    <tr key={rule.id}>
                      {/* Name */}
                      <td>
                        <strong style={{ fontSize: '0.95rem' }}>{rule.name}</strong>
                      </td>

                      {/* Direction */}
                      <td style={{ fontWeight: '500' }}>
                        <span style={{ color: rule.direction === 'Outbound' ? 'var(--color-primary)' : 'var(--color-purple)' }}>
                          {rule.direction === 'Outbound' ? 'Outbound ↗' : 'Inbound ↙'}
                        </span>
                      </td>

                      {/* Protocol */}
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.85rem' }}>
                        {rule.protocol}
                      </td>

                      {/* Remote IP & Port */}
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                        <div>IP: {rule.remoteIp}</div>
                        <div>Port: {rule.remotePort}</div>
                      </td>

                      {/* Action */}
                      <td>
                        {isBlock ? (
                          <span className="badge badge-danger"><EyeOff size={12} /> Blocked</span>
                        ) : (
                          <span className="badge badge-success"><Eye size={12} /> Allowed</span>
                        )}
                      </td>

                      {/* Delete */}
                      <td>
                        <div style={{ display: 'flex', justifyContent: 'center' }}>
                          <button
                            onClick={() => handleDelete(rule.id)}
                            disabled={deleteLoading[rule.id]}
                            className="btn btn-danger"
                            style={{ padding: '6px 10px', borderRadius: '6px' }}
                            title="Delete custom rule"
                          >
                            <Trash2 size={14} />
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
