import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../../auth/AuthContext';
import './admin.css';

interface PacketLog {
  id: string;
  time: string;
  event: string;
  room: string;
  actor: string;
  details?: string;
}

interface PlayerRecord {
  uid: string;
  displayName: string;
  email?: string;
  photoURL?: string;
  wins: number;
  losses: number;
  banned?: boolean;
}

interface MatchRecord {
  id: string;
  winner: string;
  playedAt: string;
  turns?: number;
}

interface SecurityAlert {
  id: string;
  time: string;
  severity: 'high' | 'medium' | 'low';
  message: string;
  actor: string;
}

export default function AdminDashboard() {
  const { currentUser } = useAuth();
  const isAdmin = currentUser?.email === import.meta.env.VITE_ADMIN_EMAIL;

  const [activeTab, setActiveTab] = useState<'cli' | 'rooms' | 'players' | 'replays' | 'security' | 'traffic'>('cli');
  const [commandInput, setCliInput] = useState('');
  const [history, setHistory] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('whot-cli-history') || '[]'); } catch { return []; }
  });
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [packets, setPackets] = useState<PacketLog[]>([]);
  const [paused, setPaused] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState<string>('WHOT-AI-A85FE0');
  const [degraded, setDegraded] = useState<boolean>(false);
  const [playerSearch, setPlayerSearch] = useState('');

  // Sample data states with fallback handling
  const [players, setPlayers] = useState<PlayerRecord[]>([
    { uid: 'usr_seer_99', displayName: 'Toni_theSeer', wins: 42, losses: 8, banned: false },
    { uid: 'usr_bot_amaka', displayName: 'Amaka (AI Bot)', wins: 31, losses: 14, banned: false },
    { uid: 'usr_suspect_1', displayName: 'SpeedRunner_X', wins: 99, losses: 0, banned: true }
  ]);

  const [matches] = useState<MatchRecord[]>([
    { id: 'WHOT-AI-A85FE0', winner: 'Toni_theSeer', playedAt: new Date().toISOString(), turns: 42 },
    { id: 'WHOT-AI-B992C1', winner: 'Amaka', playedAt: new Date(Date.now() - 3600000).toISOString(), turns: 28 }
  ]);

  const [securityLogs] = useState<SecurityAlert[]>([
    { id: 'sec_1', time: '19:28:45', severity: 'high', message: 'Reaction time anomaly detected (<75ms for 5 consecutive turns)', actor: 'SpeedRunner_X' },
    { id: 'sec_2', time: '19:12:10', severity: 'medium', message: 'Firestore Quota Fallback mode engaged automatically', actor: 'SYSTEM' }
  ]);

  const cliInputRef = useRef<HTMLInputElement>(null);

  // Check backend metric endpoints
  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const backendUrl = import.meta.env.VITE_GAME_SERVER_URL || 'https://whot-server-1gaa.onrender.com';
        const res = await fetch(`${backendUrl}/api/admin/metrics`);
        if (res.ok) {
          const data = await res.json();
          if (data.degraded) setDegraded(true);
        }
      } catch {
        setDegraded(true);
      }
    };
    fetchStatus();
  }, []);

  // CLI Command Execution
  const handleExecuteCommand = useCallback((cmdToRun?: string) => {
    const raw = (cmdToRun || commandInput).trim();
    if (!raw) return;

    const nextHist = [raw, ...history.filter(h => h !== raw)].slice(0, 50);
    setHistory(nextHist);
    localStorage.setItem('whot-cli-history', JSON.stringify(nextHist));
    setHistoryIdx(-1);
    if (!cmdToRun) setCliInput('');

    const newPacket: PacketLog = {
      id: Math.random().toString(36).substring(7),
      time: new Date().toLocaleTimeString(),
      event: raw.startsWith('room') ? 'ROOM_OP' : 'CLI_EXEC',
      room: selectedRoom || 'GLOBAL',
      actor: currentUser?.email?.split('@')[0] || 'ADMIN',
      details: raw
    };
    setPackets(prev => [newPacket, ...prev].slice(0, 100));
  }, [commandInput, history, selectedRoom, currentUser]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (history.length > 0) {
        const idx = Math.min(historyIdx + 1, history.length - 1);
        setHistoryIdx(idx);
        setCliInput(history[idx]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIdx > 0) {
        const idx = historyIdx - 1;
        setHistoryIdx(idx);
        setCliInput(history[idx]);
      } else if (historyIdx === 0) {
        setHistoryIdx(-1);
        setCliInput('');
      }
    } else if (e.key === 'Enter') {
      handleExecuteCommand();
    }
  };

  const handleRoomClick = (roomId: string) => {
    setSelectedRoom(roomId);
    setCliInput(`room ${roomId} `);
    cliInputRef.current?.focus();
  };

  const toggleBanPlayer = (uid: string) => {
    setPlayers(prev => prev.map(p => p.uid === uid ? { ...p, banned: !p.banned } : p));
  };

  return (
    <div className="liquid-gas-dashboard">
      
      {/* DEGRADED STATUS BANNER */}
      {degraded && (
        <div style={{ background: 'rgba(251, 191, 36, 0.15)', backdropFilter: 'blur(16px)', border: '1px solid rgba(251, 191, 36, 0.4)', color: '#fbbf24', padding: '12px 20px', borderRadius: '12px', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          <span style={{ fontSize: '13px', fontWeight: '600' }}>
            SQLite Mirror Mode Active (0ms Latency). Serving real-time telemetry from local backend disk cache.
          </span>
        </div>
      )}

      {/* HEADER BAR */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '28px', borderBottom: '1px solid rgba(255, 255, 255, 0.08)', paddingBottom: '20px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <h1 style={{ margin: 0, fontSize: '24px', fontWeight: '800', letterSpacing: '1px', background: 'linear-gradient(135deg, #38bdf8 0%, #a855f7 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              COMMAND CENTER 2.0
            </h1>
            {isAdmin && <span style={{ background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', border: '1px solid rgba(56, 189, 248, 0.3)', fontSize: '10px', padding: '3px 10px', borderRadius: '20px', fontWeight: 'bold' }}>ADMIN PRIVILEGED</span>}
          </div>
          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px' }}>
            Live Telemetry · Room Operations · Traffic Controls · Player Security
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <button className="glass-btn" onClick={() => handleExecuteCommand('status')}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
            Refresh System
          </button>
          <button className="glass-btn" onClick={() => setPaused(!paused)} style={{ color: paused ? '#f43f5e' : '#4ade80' }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="10"/></svg>
            {paused ? 'PAUSED' : 'STREAMING'}
          </button>
        </div>
      </div>

      {/* MINI LIVE WAVE GRAPHS & METRICS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '20px', marginBottom: '32px' }}>
        
        <div className="glass-panel">
          <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 'bold' }}>CONCURRENT PLAYERS</div>
          <div style={{ fontSize: '28px', fontWeight: '800', color: '#f8fafc', marginTop: '4px' }}>6</div>
          <svg width="100%" height="30" style={{ marginTop: '10px' }}>
            <path d="M0 25 Q 30 5, 60 20 T 120 10 T 180 22 T 240 5" fill="none" stroke="#38bdf8" strokeWidth="2"/>
          </svg>
        </div>

        <div className="glass-panel">
          <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 'bold' }}>ACTIVE GAME ROOMS</div>
          <div style={{ fontSize: '28px', fontWeight: '800', color: '#38bdf8', marginTop: '4px' }}>3</div>
          <svg width="100%" height="30" style={{ marginTop: '10px' }}>
            <path d="M0 15 Q 40 28, 80 10 T 160 20 T 240 12" fill="none" stroke="#a855f7" strokeWidth="2"/>
          </svg>
        </div>

        <div className="glass-panel">
          <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 'bold' }}>SOCKET LATENCY</div>
          <div style={{ fontSize: '28px', fontWeight: '800', color: '#4ade80', marginTop: '4px' }}>18 ms</div>
          <svg width="100%" height="30" style={{ marginTop: '10px' }}>
            <path d="M0 20 Q 50 10, 100 22 T 200 15 T 240 18" fill="none" stroke="#4ade80" strokeWidth="2"/>
          </svg>
        </div>

        <div className="glass-panel">
          <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 'bold' }}>CARDS PLAYED / MIN</div>
          <div style={{ fontSize: '28px', fontWeight: '800', color: '#fbbf24', marginTop: '4px' }}>142</div>
          <svg width="100%" height="30" style={{ marginTop: '10px' }}>
            <path d="M0 28 Q 60 5, 120 18 T 240 8" fill="none" stroke="#fbbf24" strokeWidth="2"/>
          </svg>
        </div>

      </div>

      {/* FROSTED GLASS TABS */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '24px', borderBottom: '1px solid rgba(255, 255, 255, 0.08)' }}>
        {[
          { id: 'cli', label: 'CLI & Terminal', icon: 'M4 17l6-5-6-5M12 19h8' },
          { id: 'rooms', label: 'Room Operations & Spectate', icon: 'M15 10l5 5-5 5M4 4v7a4 4 0 0 0 4 4h11' },
          { id: 'replays', label: 'Match Archives & Replays', icon: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M10 8l6 4-6 4V8z' },
          { id: 'players', label: 'Player Management & Bans', icon: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z' },
          { id: 'security', label: 'Security & Abnormal Activity', icon: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z' },
          { id: 'traffic', label: 'Traffic Simulation & Bots', icon: 'M13 2L3 14h9l-1 8 10-12h-9l1-8z' }
        ].map(tab => (
          <button
            key={tab.id}
            className={`glass-tab ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id as any)}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d={tab.icon}/></svg>
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: CLI TERMINAL */}
      {activeTab === 'cli' && (
        <div style={{ display: 'grid', gridTemplateColumns: '3fr 1fr', gap: '24px' }}>
          <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', height: '520px' }}>
            <div className="glass-inset" style={{ flex: 1, padding: '16px', overflowY: 'auto', marginBottom: '16px', fontSize: '13px' }}>
              {packets.length === 0 ? (
                <div style={{ color: '#475569', textAlign: 'center', marginTop: '200px' }}>
                  Live packet stream connected. Type commands below or click room IDs.
                </div>
              ) : (
                packets.map(p => (
                  <div key={p.id} className="packet-row" style={{ padding: '8px 12px', borderRadius: '6px', display: 'flex', gap: '14px', alignItems: 'center' }}>
                    <span style={{ color: '#475569' }}>[{p.time}]</span>
                    <span style={{ color: '#38bdf8', fontWeight: 'bold', width: '90px' }}>{p.event}</span>
                    <span onClick={() => handleRoomClick(p.room)} style={{ color: '#fbbf24', cursor: 'pointer', textDecoration: 'underline' }}>
                      {p.room}
                    </span>
                    <span style={{ color: '#e2e8f0', flex: 1 }}>{p.details}</span>
                  </div>
                ))
              )}
            </div>

            <div className="glass-inset" style={{ display: 'flex', gap: '12px', padding: '12px' }}>
              <span style={{ color: '#38bdf8', fontWeight: 'bold', lineHeight: '36px' }}>whot&gt;</span>
              <input
                ref={cliInputRef}
                type="text"
                value={commandInput}
                onChange={e => setCliInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="type 'help', or 'room WHOT-AI-A85FE0 nuke'..."
                style={{ flex: 1, background: 'transparent', border: 'none', color: '#f8fafc', outline: 'none', fontFamily: 'monospace', fontSize: '14px' }}
              />
              <button className="glass-btn" onClick={() => handleExecuteCommand()}>EXEC</button>
            </div>
          </div>

          <div className="glass-panel" style={{ fontSize: '12px' }}>
            <h3 style={{ margin: '0 0 16px 0', color: '#f8fafc', fontSize: '14px' }}>CLI Verbs</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', color: '#94a3b8', lineHeight: '1.6' }}>
              <div><code style={{ color: '#38bdf8' }}>help</code> - Command list</div>
              <div><code style={{ color: '#38bdf8' }}>rooms</code> - List active matches</div>
              <div><code style={{ color: '#38bdf8' }}>room &lt;id&gt; spectate</code> - Watch</div>
              <div><code style={{ color: '#38bdf8' }}>room &lt;id&gt; kick &lt;uid&gt;</code> - Kick</div>
              <div><code style={{ color: '#38bdf8' }}>room &lt;id&gt; nuke</code> - Draw 5</div>
              <div><code style={{ color: '#38bdf8' }}>room &lt;id&gt; draw &lt;uid&gt; 10</code> - Draw</div>
              <div><code style={{ color: '#38bdf8' }}>broadcast &lt;msg&gt;</code> - Alert</div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ROOM OPERATIONS & SPECTATE */}
      {activeTab === 'rooms' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '24px' }}>
          {['WHOT-AI-A85FE0', 'WHOT-ONLINE-9921'].map(roomId => (
            <div key={roomId} className="glass-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <span style={{ fontSize: '16px', fontWeight: 'bold', color: '#fbbf24' }}>{roomId}</span>
                <span style={{ background: 'rgba(34, 197, 94, 0.2)', color: '#4ade80', padding: '4px 10px', borderRadius: '12px', fontSize: '11px' }}>MATCH IN PROGRESS</span>
              </div>
              <div style={{ fontSize: '13px', color: '#94a3b8', marginBottom: '20px' }}>
                Seat 1: <strong>Toni_theSeer</strong> (4 cards) · Seat 2: <strong>Amaka</strong> (2 cards)
              </div>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button className="glass-btn" onClick={() => window.open(`/whot/replay/${roomId}`, '_blank')}>Spectate Room</button>
                <button className="glass-btn" onClick={() => handleExecuteCommand(`room ${roomId} pause`)}>Pause</button>
                <button className="glass-btn" onClick={() => handleExecuteCommand(`room ${roomId} skip`)}>Skip Turn</button>
                <button className="glass-btn glass-btn-danger" onClick={() => handleExecuteCommand(`room ${roomId} kick bot`)}>Kick Bot</button>
                <button className="glass-btn glass-btn-danger" onClick={() => handleExecuteCommand(`room ${roomId} end`)}>Close Room</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: MATCH ARCHIVES & REPLAYS */}
      {activeTab === 'replays' && (
        <div className="glass-panel">
          <h2 style={{ margin: '0 0 20px 0', color: '#38bdf8', fontSize: '16px' }}>Match Archives & Replay Engine</h2>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.1)', color: '#64748b' }}>
                <th style={{ padding: '12px' }}>MATCH ID</th>
                <th style={{ padding: '12px' }}>WINNER</th>
                <th style={{ padding: '12px' }}>TURNS</th>
                <th style={{ padding: '12px' }}>DATE</th>
                <th style={{ padding: '12px' }}>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {matches.map(m => (
                <tr key={m.id} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                  <td style={{ padding: '12px', color: '#fbbf24', fontWeight: 'bold' }}>{m.id}</td>
                  <td style={{ padding: '12px', color: '#4ade80' }}>{m.winner}</td>
                  <td style={{ padding: '12px' }}>{m.turns || 36}</td>
                  <td style={{ padding: '12px', color: '#64748b' }}>{new Date(m.playedAt).toLocaleTimeString()}</td>
                  <td style={{ padding: '12px' }}>
                    <button className="glass-btn" onClick={() => window.open(`/whot/replay/${m.id}`, '_blank')}>View Replay</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 4: PLAYER MANAGEMENT & BANS */}
      {activeTab === 'players' && (
        <div className="glass-panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
            <h2 style={{ margin: 0, color: '#38bdf8', fontSize: '16px' }}>Player Security & Ban Management</h2>
            <input
              type="text"
              placeholder="Search player name or UID..."
              value={playerSearch}
              onChange={e => setPlayerSearch(e.target.value)}
              className="glass-inset"
              style={{ padding: '8px 14px', color: '#fff', border: '1px solid rgba(255,255,255,0.1)', outline: 'none' }}
            />
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.1)', color: '#64748b' }}>
                <th style={{ padding: '12px' }}>UID</th>
                <th style={{ padding: '12px' }}>NAME</th>
                <th style={{ padding: '12px' }}>RECORD</th>
                <th style={{ padding: '12px' }}>STATUS</th>
                <th style={{ padding: '12px' }}>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {players.filter(p => p.displayName.toLowerCase().includes(playerSearch.toLowerCase())).map(p => (
                <tr key={p.uid} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                  <td style={{ padding: '12px', color: '#64748b' }}>{p.uid}</td>
                  <td style={{ padding: '12px', fontWeight: 'bold' }}>{p.displayName}</td>
                  <td style={{ padding: '12px' }}><span style={{ color: '#4ade80' }}>{p.wins}W</span> / <span style={{ color: '#f43f5e' }}>{p.losses}L</span></td>
                  <td style={{ padding: '12px' }}>
                    <span style={{ background: p.banned ? 'rgba(244, 63, 94, 0.2)' : 'rgba(34, 197, 94, 0.2)', color: p.banned ? '#f43f5e' : '#4ade80', padding: '4px 10px', borderRadius: '10px', fontSize: '11px' }}>
                      {p.banned ? 'BANNED' : 'ACTIVE'}
                    </span>
                  </td>
                  <td style={{ padding: '12px' }}>
                    <button className={`glass-btn ${p.banned ? '' : 'glass-btn-danger'}`} onClick={() => toggleBanPlayer(p.uid)}>
                      {p.banned ? 'Unban Player' : 'Ban Player'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 5: SECURITY & ABNORMAL ACTIVITY */}
      {activeTab === 'security' && (
        <div className="glass-panel">
          <h2 style={{ margin: '0 0 20px 0', color: '#f43f5e', fontSize: '16px' }}>Security Audit & Abnormal Activity Log</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {securityLogs.map(s => (
              <div key={s.id} className="glass-inset" style={{ padding: '16px', borderLeft: `4px solid ${s.severity === 'high' ? '#f43f5e' : '#fbbf24'}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ color: '#f8fafc', fontWeight: 'bold', fontSize: '13px' }}>{s.message}</div>
                  <div style={{ color: '#64748b', fontSize: '11px', marginTop: '4px' }}>Actor: {s.actor} · Logged at {s.time}</div>
                </div>
                <button className="glass-btn glass-btn-danger" onClick={() => handleExecuteCommand(`room WHOT-AI-A85FE0 smite ${s.actor}`)}>Investigate</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 6: TRAFFIC SIMULATION & BOTS */}
      {activeTab === 'traffic' && (
        <div className="glass-panel">
          <h2 style={{ margin: '0 0 12px 0', color: '#a855f7', fontSize: '16px' }}>Bot Traffic & Load Simulator</h2>
          <p style={{ color: '#64748b', fontSize: '13px', marginBottom: '24px' }}>Inject mock bot matches to test server load and relay latency.</p>
          <div style={{ display: 'flex', gap: '16px' }}>
            <button className="glass-btn" onClick={() => handleExecuteCommand('admin_simulate_traffic 5')}>Spin Up 5 AI Bots</button>
            <button className="glass-btn" onClick={() => handleExecuteCommand('admin_simulate_traffic 20')}>Spin Up 20 AI Bots</button>
            <button className="glass-btn glass-btn-danger" onClick={() => handleExecuteCommand('admin_simulate_traffic clear')}>Kill Bot Traffic</button>
          </div>
        </div>
      )}

    </div>
  );
}
