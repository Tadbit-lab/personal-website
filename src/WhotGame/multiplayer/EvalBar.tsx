export interface EvalBarProps {
  probabilities: Record<string, number>;
  players: Array<{ uid: string; name: string }>;
  turnNumber?: number;
}

export default function EvalBar({ probabilities, players, turnNumber }: EvalBarProps) {
  if (!players || players.length === 0) return null;

  const fallbackPct = Math.round((100 / players.length) * 10) / 10;
  const hasAny = players.some((p) => typeof probabilities[p.uid] === "number");

  return (
    <div className="whot-eval-bar-wrapper" style={{ width: "100%", margin: "10px 0 14px", padding: "10px 14px", borderRadius: 10, background: "rgba(15, 23, 22, 0.78)", border: "1px solid rgba(99, 214, 173, 0.22)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 6, fontSize: 11, fontFamily: '"DM Mono", monospace', color: "#94a3b8" }}>
        <span style={{ color: "#63d6ad", fontWeight: 700, letterSpacing: "0.08em" }}>
          WIN EVAL {turnNumber !== undefined ? "· TURN " + turnNumber : ""}
        </span>
        <span style={{ color: "#dce5df", fontWeight: 600 }}>
          {players.map((p) => {
            const val = hasAny ? (probabilities[p.uid] ?? 0) : fallbackPct;
            return `${p.name}: ${Number.isInteger(val) ? val : val.toFixed(1)}%`;
          }).join("  |  ")}
        </span>
      </div>
      <div style={{ display: "flex", height: 10, borderRadius: 6, overflow: "hidden", background: "#0b1210", border: "1px solid rgba(255,255,255,0.08)" }}>
        {players.map((p, idx) => {
          const pct = hasAny ? Math.max(0, probabilities[p.uid] ?? 0) : fallbackPct;
          const themeColors = ["#2dd4bf", "#f59e0b", "#d4a017", "#94a3b8", "#ef4444", "#a855f7"];
          return (
            <div
              key={p.uid}
              style={{
                width: `${pct}%`,
                background: themeColors[idx % themeColors.length],
                transition: "width 0.38s cubic-bezier(0.22, 1, 0.36, 1)",
                boxShadow: "inset 0 1px rgba(255,255,255,0.22)",
              }}
              title={`${p.name}: ${pct}% win probability`}
            />
          );
        })}
      </div>
    </div>
  );
}
