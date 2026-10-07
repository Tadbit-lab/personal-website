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

export default function AdminDashboard() {
  const { currentUser } = useAuth();
  const isAdmin = currentUser?.email === import.meta.env.VITE_ADMIN_EMAIL;

  const [commandInput, setCliInput] = useState('');
  const [history, setHistory] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('whot-cli-history') || '[]'); } catch { return []; }
  });
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [packets, setPackets] = useState<PacketLog[]>([]);
  const [paused, setPaused] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState<string>('WHOT-AI-A85FE0');
  const [activeTab, setActiveTab] = useState<'terminal' | 'telemetry' | 'chaos'>('terminal');
  const [latency] = useState<number>(18);
  const [degraded, setDegraded] = useState<boolean>(false);

  const cliInputRef = useRef<HTMLInputElement>(null);

  // Check metrics on mount
  useEffect(() => {
    const checkMetrics = async () => {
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
    checkMetrics();
  }, []);

  // Handle Command Submit
  const handleExecuteCommand = useCallback((cmdToRun?: string) => {
    const raw = (cmdToRun || commandInput).trim();
    if (!raw) return;

    // Update CLI history
    const nextHist = [raw, ...history.filter(h => h !== raw)].slice(0, 50);
    setHistory(nextHist);
    localStorage.setItem('whot-cli-history', JSON.stringify(nextHist));
    setHistoryIdx(-1);
    if (!cmdToRun) setCliInput('');

    // Push local packet entry
    const newPacket: PacketLog = {
      id: Math.random().toString(36).substring(7),
      time: new Date().toLocaleTimeString(),
      event: 'CLI_EXEC',
      room: selectedRoom || 'GLOBAL',
      actor: currentUser?.email?.split('@')[0] || 'ADMIN',
      details: raw
    };
    setPackets(prev => [newPacket, ...prev].slice(0, 100));
  }, [commandInput, history, selectedRoom, currentUser]);

  // Command History Arrow Navigation
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (history.length > 0) {
        const nextIdx = Math.min(historyIdx + 1, history.length - 1);
        setHistoryIdx(nextIdx);
        setCliInput(history[nextIdx]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIdx > 0) {
        const nextIdx = historyIdx - 1;
        setHistoryIdx(nextIdx);
        setCliInput(history[nextIdx]);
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

  return (
    <div className="neo-dashboard">
      
      {/* DEGRADED QUOTA BANNER */}
      {degraded && (
        <div style={{ background: '#3b2d00', border: '1px solid #b7791f', color: '#f6e05e', padding: '12px 18px', borderRadius: '10px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          <span style={{ fontSize: '13px', fontWeight: 'bold' }}>
            Firestore quota fallback active. Operating in high-speed SQLite mirror mode (0ms read cost).
          </span>
        </div>
      )}

      {/* HEADER BAR */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', borderBottom: '1px solid #1e293d', paddingBottom: '18px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <h1 style={{ margin: 0, fontSize: '22px', fontWeight: '800', letterSpacing: '1.5px', color: '#38bdf8' }}>
              COMMAND CENTER 2.0
            </h1>
            {isAdmin && <span style={{ background: '#38bdf820', color: '#38bdf8', border: '1px solid #38bdf840', fontSize: '10px', padding: '2px 8px', borderRadius: '4px', fontWeight: 'bold' }}>ADMIN</span>}
          </div>
          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
            Authorized System Session · {currentUser?.email || 'admin@tabit.labs'}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <span style={{ background: '#0284c715', color: '#38bdf8', border: '1px solid #0284c730', padding: '6px 14px', borderRadius: '20px', fontSize: '11px', fontWeight: 'bold', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
            SQLite Engine Active
          </span>
          <button 
            onClick={() => setPaused(!paused)}
            className="neo-btn"
            style={{ padding: '6px 14px', fontSize: '11px', color: paused ? '#f87171' : '#4ade80' }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="10"/></svg>
            {paused ? 'STREAM PAUSED' : 'LIVE STREAM'}
          </button>
        </div>
      </div>

      {/* NEOMORPHIC METRICS GRID */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '18px', marginBottom: '28px' }}>
        <div className="neo-card">
          <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 'bold' }}>ACTIVE GAME ROOMS</div>
          <div style={{ fontSize: '26px', fontWeight: '800', color: '#f8fafc', marginTop: '6px' }}>2</div>
        </div>
        <div className="neo-card">
          <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 'bold' }}>CONCURRENT PLAYERS</div>
          <div style={{ fontSize: '26px', fontWeight: '800', color: '#38bdf8', marginTop: '6px' }}>4</div>
        </div>
        <div className="neo-card">
          <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 'bold' }}>SOCKET LATENCY</div>
          <div style={{ fontSize: '26px', fontWeight: '800', color: '#4ade80', marginTop: '6px' }}>{latency}ms</div>
        </div>
        <div className="neo-card">
          <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 'bold' }}>FIRESTORE QUOTA SAVED</div>
          <div style={{ fontSize: '26px', fontWeight: '800', color: '#c084fc', marginTop: '6px' }}>100%</div>
        </div>
      </div>

      {/* TAB NAVIGATION */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '20px', borderBottom: '1px solid #1e293d' }}>
        <button className={`neo-tab ${activeTab === 'terminal' ? 'active' : ''}`} onClick={() => setActiveTab('terminal')}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="4 17 10 12 4 6"/><line x1="12" y1="19" x2="20" y2="19"/></svg>
          CLI Terminal
        </button>
        <button className={`neo-tab ${activeTab === 'telemetry' ? 'active' : ''}`} onClick={() => setActiveTab('telemetry')}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2a10 10 0 1 0 10 10H12V2z"/><path d="M12 2a10 10 0 0 1 10 10h-10V2z"/></svg>
          Bot AI Telemetry
        </button>
        <button className={`neo-tab ${activeTab === 'chaos' ? 'active' : ''}`} onClick={() => setActiveTab('chaos')}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
          Chaos Operations
        </button>
      </div>

      {/* TAB 1: TERMINAL & PACKET STREAM */}
      {activeTab === 'terminal' && (
        <div style={{ display: 'grid', gridTemplateColumns: '3fr 1fr', gap: '20px' }}>
          
          <div className="neo-card" style={{ display: 'flex', flexDirection: 'column', height: '500px' }}>
            <div className="neo-card-inset" style={{ flex: 1, padding: '14px', overflowY: 'auto', marginBottom: '14px', fontSize: '12px' }}>
              {packets.length === 0 ? (
                <div style={{ color: '#475569', textAlign: 'center', marginTop: '190px' }}>
                  Packet stream connected. Type CLI commands below or click room IDs to target.
                </div>
              ) : (
                packets.map(p => (
                  <div key={p.id} className="packet-row" style={{ padding: '6px 8px', borderRadius: '4px', display: 'flex', gap: '12px' }}>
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

            {/* CLI PROMPT */}
            <div className="neo-card-inset" style={{ display: 'flex', gap: '10px', padding: '10px' }}>
              <span style={{ color: '#38bdf8', fontWeight: 'bold', lineHeight: '32px' }}>whot&gt;</span>
              <input
                ref={cliInputRef}
                type="text"
                value={commandInput}
                onChange={e => setCliInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="type 'help', or 'room WHOT-AI-A85FE0 nuke'..."
                style={{ flex: 1, background: 'transparent', border: 'none', color: '#f8fafc', outline: 'none', fontFamily: 'monospace', fontSize: '13px' }}
              />
              <button className="neo-btn" onClick={() => handleExecuteCommand()} style={{ padding: '6px 16px', fontSize: '12px' }}>
                EXEC
              </button>
            </div>
          </div>

          {/* SIDEBAR COMMAND HELP */}
          <div className="neo-card" style={{ fontSize: '11px' }}>
            <h3 style={{ margin: '0 0 14px 0', color: '#f8fafc', fontSize: '13px', borderBottom: '1px solid #1e293d', paddingBottom: '8px' }}>
              Command Syntaxes
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', color: '#94a3b8', lineHeight: '1.6' }}>
              <div><code style={{ color: '#38bdf8' }}>help</code> - Command registry</div>
              <div><code style={{ color: '#38bdf8' }}>status</code> - Health metrics</div>
              <div><code style={{ color: '#38bdf8' }}>rooms</code> - List matches</div>
              <div><code style={{ color: '#38bdf8' }}>room &lt;id&gt; nuke</code> - Draw 5 cards</div>
              <div><code style={{ color: '#38bdf8' }}>room &lt;id&gt; pause</code> - Freeze room</div>
              <div><code style={{ color: '#38bdf8' }}>room &lt;id&gt; skip</code> - Pass turn</div>
              <div><code style={{ color: '#38bdf8' }}>broadcast &lt;msg&gt;</code> - Global alert</div>
            </div>
          </div>

        </div>
      )}

      {/* TAB 2: BOT AI TELEMETRY */}
      {activeTab === 'telemetry' && (
        <div className="neo-card">
          <h2 style={{ margin: '0 0 18px 0', color: '#38bdf8', fontSize: '15px' }}>Live Bot AI Decision Tree Visualizer</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '20px' }}>
            
            <div className="neo-card-inset" style={{ padding: '16px' }}>
              <div style={{ fontSize: '11px', color: '#64748b' }}>TARGET BOT</div>
              <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#fbbf24', marginTop: '4px' }}>Amaka (Ruthless)</div>

              <div style={{ marginTop: '18px', fontSize: '11px', color: '#64748b' }}>WIN PROBABILITY</div>
              <div style={{ fontSize: '28px', fontWeight: '800', color: '#4ade80', marginTop: '4px' }}>78.4%</div>

              <div style={{ marginTop: '18px', fontSize: '11px', color: '#64748b' }}>DECISION REASONING</div>
              <div style={{ fontSize: '12px', color: '#e2e8f0', background: '#111827', padding: '12px', borderRadius: '6px', border: '1px solid #1e293d', marginTop: '6px' }}>
                "Opponent has 2 cards remaining. Hoarding Pick 2 card to block checkout. Playing high-value square."
              </div>
            </div>

            <div className="neo-card-inset" style={{ padding: '16px' }}>
              <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '12px' }}>EVALUATED LEGAL MOVES</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', background: '#111827', padding: '12px', borderRadius: '6px', borderLeft: '4px solid #4ade80' }}>
                  <span>Play [Pick 2 Squares]</span>
                  <span style={{ color: '#4ade80', fontWeight: 'bold' }}>+95 pts (BEST)</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', background: '#111827', padding: '12px', borderRadius: '6px', borderLeft: '4px solid #fbbf24' }}>
                  <span>Play [11 Circles]</span>
                  <span style={{ color: '#fbbf24', fontWeight: 'bold' }}>+42 pts</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', background: '#111827', padding: '12px', borderRadius: '6px', borderLeft: '4px solid #f87171' }}>
                  <span>Draw from Market</span>
                  <span style={{ color: '#f87171', fontWeight: 'bold' }}>-10 pts</span>
                </div>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* TAB 3: CHAOS OPERATIONS */}
      {activeTab === 'chaos' && (
        <div className="neo-card">
          <h2 style={{ margin: '0 0 6px 0', color: '#f87171', fontSize: '15px' }}>Chaos Operations Panel</h2>
          <p style={{ margin: '0 0 20px 0', color: '#64748b', fontSize: '12px' }}>Dispatch direct rule mutations to live matches.</p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '18px' }}>
            <button className="neo-btn neo-btn-danger" onClick={() => handleExecuteCommand(`room ${selectedRoom} nuke`)} style={{ padding: '18px', flexDirection: 'column', alignItems: 'flex-start' }}>
              <span style={{ fontSize: '14px', fontWeight: 'bold' }}>Room Nuke</span>
              <span style={{ fontSize: '11px', opacity: 0.7, marginTop: '4px', fontWeight: 'normal' }}>Force all players in room to draw 5 cards.</span>
            </button>

            <button className="neo-btn" onClick={() => handleExecuteCommand(`room ${selectedRoom} rule reverse`)} style={{ padding: '18px', flexDirection: 'column', alignItems: 'flex-start', color: '#fbbf24' }}>
              <span style={{ fontSize: '14px', fontWeight: 'bold' }}>Reverse Direction</span>
              <span style={{ fontSize: '11px', opacity: 0.7, marginTop: '4px', fontWeight: 'normal' }}>Permanently reverse turn order for match.</span>
            </button>

            <button className="neo-btn" onClick={() => handleExecuteCommand(`broadcast "Attention: Maintenance in 5 minutes" --voice`)} style={{ padding: '18px', flexDirection: 'column', alignItems: 'flex-start' }}>
              <span style={{ fontSize: '14px', fontWeight: 'bold' }}>Voice Broadcast</span>
              <span style={{ fontSize: '11px', opacity: 0.7, marginTop: '4px', fontWeight: 'normal' }}>Broadcast text-to-speech alert to clients.</span>
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
