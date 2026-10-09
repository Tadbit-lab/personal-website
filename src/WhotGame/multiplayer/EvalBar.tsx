export interface EvalBarProps {
  probabilities: Record<string, number>;
  players: Array<{ uid: string; name: string }>;
  turnNumber?: number;
}

export default function EvalBar({ probabilities, players, turnNumber }: EvalBarProps) {
  if (!players || players.length === 0) return null;

  return (
    <div className="whot-eval-bar-wrapper" style={{ width: "100%", margin: "14px 0 18px", padding: "12px 14px", borderRadius: 10, background: "rgba(15, 23, 22, 0.75)", border: "1px solid rgba(99, 214, 173, 0.22)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6, fontSize: 11, fontFamily: '"DM Mono", monospace', color: "#94a3b8" }}>
        <span style={{ color: "#63d6ad", fontWeight: 700, letterSpacing: "0.08em" }}>
          ENGINE EVALUATION {turnNumber !== undefined ? "· TURN " + turnNumber : ""}
        </span>
        <span style={{ color: "#dce5df", fontWeight: 600 }}>
          {players.map(p => p.name + ": " + (probabilities[p.uid] || 0) + "%").join("  |  ")}
        </span>
      </div>
      <div style={{ display: "flex", height: 12, borderRadius: 6, overflow: "hidden", background: "#0b1210", border: "1px solid rgba(255,255,255,0.08)" }}>
        {players.map((p, idx) => {
          const pct = Math.max(1, probabilities[p.uid] || Math.round(100 / players.length));
          const themeColors = ["#34d399", "#f3bd61", "#c084fc", "#52cdb0", "#f87171"];
          return (
            <div
              key={p.uid}
              style={{
                width: pct + "%",
                background: themeColors[idx % themeColors.length],
                transition: "width 0.35s ease-in-out",
                boxShadow: "inset 0 1px rgba(255,255,255,0.2)"
              }}
              title={p.name + ": " + pct + "% win probability"}
            />
          );
        })}
      </div>
    </div>
  );
}
