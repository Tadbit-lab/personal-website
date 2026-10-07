import React, { useState, useRef } from 'react';
import './admin.css';

interface PacketLog {
  id: string;
  time: string;
  event: string;
  room: string;
  actor: string;
  details?: string;
  duration?: number;
}

export default function AdminDashboard() {

  const [commandInput, setCliInput] = useState('');
  const [history, setHistory] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('whot-cli-history') || '[]'); } catch { return []; }
  });
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [packets, setPackets] = useState<PacketLog[]>([]);
  const [paused, setPaused] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'terminal' | 'telemetry' | 'chaos'>('terminal');

  const cliInputRef = useRef<HTMLInputElement>(null);

  // Handle Command Submission
  const handleExecuteCommand = (cmdToRun?: string) => {
    const raw = (cmdToRun || commandInput).trim();
    if (!raw) return;

    // Save history
    const nextHist = [raw, ...history.filter(h => h !== raw)].slice(0, 50);
    setHistory(nextHist);
    localStorage.setItem('whot-cli-history', JSON.stringify(nextHist));
    setHistoryIdx(-1);
    if (!cmdToRun) setCliInput('');

    // Send packet log visually
    const newPacket: PacketLog = {
      id: Math.random().toString(36).substring(7),
      time: new Date().toLocaleTimeString(),
      event: 'CLI_EXEC',
      room: selectedRoom || 'GLOBAL',
      actor: 'ADMIN',
      details: raw,
      duration: 0
    };
    setPackets(prev => [newPacket, ...prev].slice(0, 100));
  };

  // Keyboard navigation for CLI history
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

  // Auto fill room ID into command when clicked in logs
  const handleRoomClick = (roomId: string) => {
    setSelectedRoom(roomId);
    setCliInput(`room ${roomId} `);
    cliInputRef.current?.focus();
  };

  return (
    <div className="admin-dashboard-v2" style={{ padding: '24px', background: '#0a0d14', color: '#e2e8f0', minHeight: '100vh', fontFamily: 'monospace' }}>
      
      {/* HEADER */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1px solid #1e293b', paddingBottom: '16px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '22px', fontWeight: 'bold', letterSpacing: '1px', color: '#38bdf8' }}>
            COMMAND CENTER 2.0
          </h1>
          <span style={{ fontSize: '12px', color: '#64748b' }}>Authorized Administrator Terminal</span>
        </div>

        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <span style={{ background: '#0284c720', color: '#38bdf8', border: '1px solid #0284c740', padding: '4px 12px', borderRadius: '20px', fontSize: '12px' }}>
            ⚡ Engine: SQLite Mirror (0ms)
          </span>
          <button 
            onClick={() => setPaused(!paused)}
            style={{ background: paused ? '#ef444420' : '#22c55e20', color: paused ? '#ef4444' : '#22c55e', border: `1px solid ${paused ? '#ef444440' : '#22c55e40'}`, padding: '6px 14px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}
          >
            {paused ? 'PAUSED' : 'LIVE LOGS'}
          </button>
        </div>
      </div>

      {/* QUICK STATS STRIP */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '24px' }}>
        <div style={{ background: '#111827', border: '1px solid #1f2937', padding: '16px', borderRadius: '8px' }}>
          <div style={{ fontSize: '11px', color: '#9ca3af' }}>ACTIVE ROOMS</div>
          <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#f8fafc', marginTop: '4px' }}>4</div>
        </div>
        <div style={{ background: '#111827', border: '1px solid #1f2937', padding: '16px', borderRadius: '8px' }}>
          <div style={{ fontSize: '11px', color: '#9ca3af' }}>CONCURRENT PLAYERS</div>
          <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#38bdf8', marginTop: '4px' }}>8</div>
        </div>
        <div style={{ background: '#111827', border: '1px solid #1f2937', padding: '16px', borderRadius: '8px' }}>
          <div style={{ fontSize: '11px', color: '#9ca3af' }}>SOCKET LATENCY</div>
          <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#4ade80', marginTop: '4px' }}>18ms</div>
        </div>
        <div style={{ background: '#111827', border: '1px solid #1f2937', padding: '16px', borderRadius: '8px' }}>
          <div style={{ fontSize: '11px', color: '#9ca3af' }}>FIRESTORE QUOTA SAVED</div>
          <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#a855f7', marginTop: '4px' }}>100%</div>
        </div>
      </div>

      {/* TAB NAVIGATION */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', borderBottom: '1px solid #1e293b' }}>
        {['terminal', 'telemetry', 'chaos'].map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab as any)}
            style={{
              padding: '10px 20px',
              background: activeTab === tab ? '#1e293b' : 'transparent',
              color: activeTab === tab ? '#38bdf8' : '#94a3b8',
              border: 'none',
              borderBottom: activeTab === tab ? '2px solid #38bdf8' : '2px solid transparent',
              cursor: 'pointer',
              fontWeight: 'bold',
              textTransform: 'uppercase',
              fontSize: '12px'
            }}
          >
            {tab === 'terminal' && '💻 CLI Terminal'}
            {tab === 'telemetry' && '🧠 Bot AI Telemetry'}
            {tab === 'chaos' && '⚡ Chaos Controls'}
          </button>
        ))}
      </div>

      {/* TAB 1: CLI TERMINAL */}
      {activeTab === 'terminal' && (
        <div style={{ display: 'grid', gridTemplateColumns: '3fr 1fr', gap: '16px' }}>
          
          {/* PACKET FEED & CLI INPUT */}
          <div style={{ background: '#0b0f19', border: '1px solid #1e293b', borderRadius: '8px', padding: '16px', display: 'flex', flexDirection: 'column', height: '480px' }}>
            <div style={{ flex: 1, overflowY: 'auto', marginBottom: '12px', fontSize: '13px' }}>
              {packets.length === 0 ? (
                <div style={{ color: '#475569', textAlign: 'center', marginTop: '180px' }}>
                  Packet stream active. Type commands below or click room IDs.
                </div>
              ) : (
                packets.map(p => (
                  <div key={p.id} style={{ padding: '6px 0', borderBottom: '1px solid #1e293b40', display: 'flex', gap: '12px' }}>
                    <span style={{ color: '#64748b' }}>[{p.time}]</span>
                    <span style={{ color: '#38bdf8', fontWeight: 'bold' }}>{p.event}</span>
                    <span 
                      onClick={() => handleRoomClick(p.room)}
                      style={{ color: '#f59e0b', cursor: 'pointer', textDecoration: 'underline' }}
                    >
                      {p.room}
                    </span>
                    <span style={{ color: '#e2e8f0' }}>{p.details}</span>
                  </div>
                ))
              )}
            </div>

            {/* INPUT BAR */}
            <div style={{ display: 'flex', gap: '8px', background: '#1e293b', padding: '8px', borderRadius: '6px' }}>
              <span style={{ color: '#38bdf8', fontWeight: 'bold', lineHeight: '32px', paddingLeft: '8px' }}>whot&gt;</span>
              <input
                ref={cliInputRef}
                type="text"
                value={commandInput}
                onChange={e => setCliInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="type 'help', or 'room WHOT-AI-101 nuke'..."
                style={{ flex: 1, background: 'transparent', border: 'none', color: '#f8fafc', outline: 'none', fontFamily: 'monospace', fontSize: '14px' }}
              />
              <button
                onClick={() => handleExecuteCommand()}
                style={{ background: '#0284c7', color: '#fff', border: 'none', padding: '0 16px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
              >
                EXEC
              </button>
            </div>
          </div>

          {/* HELP & SHORTCUTS PANEL */}
          <div style={{ background: '#0b0f19', border: '1px solid #1e293b', borderRadius: '8px', padding: '16px', fontSize: '12px' }}>
            <h3 style={{ margin: '0 0 12px 0', color: '#f8fafc', fontSize: '14px' }}>CLI Commands Reference</h3>
            <ul style={{ paddingLeft: '16px', margin: 0, color: '#94a3b8', lineHeight: '1.8' }}>
              <li><code style={{ color: '#38bdf8' }}>help</code> - List commands</li>
              <li><code style={{ color: '#38bdf8' }}>status</code> - System health</li>
              <li><code style={{ color: '#38bdf8' }}>rooms</code> - Active matches</li>
              <li><code style={{ color: '#38bdf8' }}>room &lt;id&gt; nuke</code> - Draw 5 cards</li>
              <li><code style={{ color: '#38bdf8' }}>room &lt;id&gt; pause</code> - Freeze turn</li>
              <li><code style={{ color: '#38bdf8' }}>room &lt;id&gt; smite</code> - Skip actor</li>
            </ul>
          </div>
        </div>
      )}

      {/* TAB 2: AI TELEMETRY */}
      {activeTab === 'telemetry' && (
        <div style={{ background: '#0b0f19', border: '1px solid #1e293b', borderRadius: '8px', padding: '24px' }}>
          <h2 style={{ margin: '0 0 16px 0', color: '#38bdf8', fontSize: '16px' }}>Bot AI Decision Tree Visualizer</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '24px' }}>
            <div style={{ background: '#111827', padding: '16px', borderRadius: '8px' }}>
              <div style={{ fontSize: '12px', color: '#9ca3af' }}>ACTIVE BOT</div>
              <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#f59e0b', marginTop: '4px' }}>Amaka (Ruthless)</div>
              
              <div style={{ marginTop: '16px', fontSize: '12px', color: '#9ca3af' }}>CALCULATED WIN PROBABILITY</div>
              <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#4ade80', marginTop: '4px' }}>78.4%</div>

              <div style={{ marginTop: '16px', fontSize: '12px', color: '#9ca3af' }}>REASONING</div>
              <p style={{ fontSize: '13px', color: '#e2e8f0', background: '#1e293b', padding: '10px', borderRadius: '6px' }}>
                "Holding Pick 2 card. Opponent has 2 cards remaining. Strategic hold activated to block opponent checkout."
              </p>
            </div>

            <div style={{ background: '#111827', padding: '16px', borderRadius: '8px' }}>
              <div style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '12px' }}>EVALUATED LEGAL MOVES (HEURISTIC SCORES)</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', background: '#1e293b', padding: '10px', borderRadius: '6px', borderLeft: '4px solid #4ade80' }}>
                  <span>Play [Pick 2 Squares]</span>
                  <span style={{ color: '#4ade80', fontWeight: 'bold' }}>+95 pts (BEST)</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', background: '#1e293b', padding: '10px', borderRadius: '6px', borderLeft: '4px solid #f59e0b' }}>
                  <span>Play [11 Circles]</span>
                  <span style={{ color: '#f59e0b', fontWeight: 'bold' }}>+42 pts</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', background: '#1e293b', padding: '10px', borderRadius: '6px', borderLeft: '4px solid #ef4444' }}>
                  <span>Draw from Market</span>
                  <span style={{ color: '#ef4444', fontWeight: 'bold' }}>-10 pts</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CHAOS CONTROLS */}
      {activeTab === 'chaos' && (
        <div style={{ background: '#0b0f19', border: '1px solid #1e293b', borderRadius: '8px', padding: '24px' }}>
          <h2 style={{ margin: '0 0 8px 0', color: '#ef4444', fontSize: '16px' }}>Chaos Operations Panel</h2>
          <p style={{ margin: '0 0 20px 0', color: '#64748b', fontSize: '13px' }}>Force instant rules and penalties onto active matches.</p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
            <button
              onClick={() => handleExecuteCommand(`room ${selectedRoom || 'ACTIVE'} nuke`)}
              style={{ background: '#ef444420', color: '#ef4444', border: '1px solid #ef444460', padding: '16px', borderRadius: '8px', cursor: 'pointer', textAlign: 'left' }}
            >
              <div style={{ fontWeight: 'bold', fontSize: '14px' }}>💣 Room Nuke</div>
              <div style={{ fontSize: '11px', opacity: 0.8, marginTop: '4px' }}>Force all players in room to draw 5 cards instantly.</div>
            </button>

            <button
              onClick={() => handleExecuteCommand(`room ${selectedRoom || 'ACTIVE'} rule reverse`)}
              style={{ background: '#f59e0b20', color: '#f59e0b', border: '1px solid #f59e0b60', padding: '16px', borderRadius: '8px', cursor: 'pointer', textAlign: 'left' }}
            >
              <div style={{ fontWeight: 'bold', fontSize: '14px' }}>🔄 Reverse Direction</div>
              <div style={{ fontSize: '11px', opacity: 0.8, marginTop: '4px' }}>Permanently reverse player turn order for the match.</div>
            </button>

            <button
              onClick={() => handleExecuteCommand(`broadcast "Attention: Server update in 5 minutes" --voice`)}
              style={{ background: '#38bdf820', color: '#38bdf8', border: '1px solid #38bdf860', padding: '16px', borderRadius: '8px', cursor: 'pointer', textAlign: 'left' }}
            >
              <div style={{ fontWeight: 'bold', fontSize: '14px' }}>📢 Voice Broadcast</div>
              <div style={{ fontSize: '11px', opacity: 0.8, marginTop: '4px' }}>Broadcast a text-to-speech announcement to all clients.</div>
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
