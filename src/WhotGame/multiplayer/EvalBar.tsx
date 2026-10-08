export interface EvalBarProps {
  probabilities: Record<string, number>;
  players: Array<{ uid: string; name: string }>;
}

export default function EvalBar({ probabilities, players }: EvalBarProps) {
  if (!players || players.length === 0) return null;

  return (
    <div className="whot-eval-bar-wrapper" style={{ width: '100%', margin: '10px 0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, fontSize: 11, fontFamily: '"DM Mono", monospace', color: '#94a3b8' }}>
        <span>ENGINE EVALUATION</span>
        <span>{players.map(p => `${p.name}: ${probabilities[p.uid] || 0}%`).join(' · ')}</span>
      </div>
      <div style={{ display: 'flex', height: 10, borderRadius: 5, overflow: 'hidden', background: '#0f172a', border: '1px solid rgba(255,255,255,0.1)' }}>
        {players.map((p, idx) => {
          const pct = probabilities[p.uid] || Math.round(100 / players.length);
          const themeColors = ['#34d399', '#f3bd61', '#c084fc', '#52cdb0', '#f87171'];
          return (
            <div
              key={p.uid}
              style={{
                width: `${pct}%`,
                background: themeColors[idx % themeColors.length],
                transition: 'width 0.4s ease-in-out',
              }}
              title={`${p.name}: ${pct}%`}
            />
          );
        })}
      </div>
    </div>
  );
}
