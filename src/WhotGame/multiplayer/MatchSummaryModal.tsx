import { Link } from "react-router-dom";

export interface MatchSummaryData {
  matchId?: string | null;
  oldRating: number;
  newRating: number;
  ratingDelta: number;
  rankTierTitle: string;
  rankTierColor: string;
  playstyleTags: string[];
  coachTip: string;
  unlockedAchievements: string[];
  isWinner: boolean;
  isAdmin?: boolean;
}

export interface MatchSummaryModalProps {
  summary: MatchSummaryData;
  onNextMatch: () => void;
  onClose: () => void;
}

export function TrophyIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#63d6ad" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: "middle", marginRight: 8 }}>
      <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
      <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
      <path d="M4 22h16" />
      <path d="M10 14.66V17c0 .55-.45 1-1 1H7c-.55 0-1 .45-1 1v2h12v-2c0-.55-.45-1-1-1h-2c-.55 0-1-.45-1-1v-2.34" />
      <path d="M18 4H6v7a6 6 0 0 0 12 0V4z" />
    </svg>
  );
}

export function LightbulbIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#f3bd61" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: "middle", marginRight: 6 }}>
      <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
      <path d="M9 18h6" />
      <path d="M10 22h4" />
    </svg>
  );
}

export function AdminBoltIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#f3bd61" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: "middle", marginRight: 6 }}>
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}

export function ArrowRightIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: "middle", marginLeft: 6 }}>
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="12 5 19 12 12 19" />
    </svg>
  );
}

export default function MatchSummaryModal({ summary, onNextMatch, onClose }: MatchSummaryModalProps) {
  const isPositive = summary.ratingDelta >= 0;

  return (
    <div className="whot-modal-backdrop" style={{
      position: "fixed", inset: 0, zIndex: 9999,
      background: "rgba(5, 12, 10, 0.88)", backdropFilter: "blur(16px)",
      display: "grid", placeItems: "center", padding: 20
    }}>
      <div className="whot-modal-card" style={{
        width: "min(100%, 520px)", background: "linear-gradient(145deg, rgba(20, 35, 30, 0.95), rgba(10, 20, 17, 0.98))",
        border: "1px solid rgba(99, 214, 173, 0.35)", borderRadius: 22, padding: 28,
        boxShadow: "0 30px 90px rgba(0,0,0,0.85)", color: "#f2f0e9", fontFamily: '"Manrope", sans-serif'
      }}>
        <div style={{ textAlign: "center", marginBottom: 22 }}>
          <span style={{ color: "#63d6ad", font: '600 11px "DM Mono", monospace', letterSpacing: "0.14em" }}>
            MATCH COMPLETE · RANKED PLAY
          </span>
          <h2 style={{ margin: "6px 0 0", fontSize: 28, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>
            {summary.isWinner && <TrophyIcon />}
            {summary.isWinner ? "VICTORY" : "MATCH ENDED"}
          </h2>
        </div>

        <div style={{
          background: "rgba(0,0,0,0.4)", border: "1px solid rgba(255,255,255,0.1)",
          borderRadius: 16, padding: 20, textAlign: "center", marginBottom: 20
        }}>
          <div style={{ fontSize: 11, color: "#94a3b8", font: '600 11px "DM Mono", monospace', marginBottom: 6 }}>
            RATING ADJUSTMENT
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, fontFamily: '"DM Mono", monospace' }}>
            <span>{summary.oldRating}</span>
            <span style={{ color: "#64748b", margin: "0 12px" }}>
              <ArrowRightIcon />
            </span>
            <span style={{ color: summary.rankTierColor }}>{summary.newRating}</span>
            <span style={{
              marginLeft: 12, padding: "3px 10px", borderRadius: 8, fontSize: 15,
              color: isPositive ? "#34d399" : "#f87171",
              background: isPositive ? "rgba(52,211,153,0.16)" : "rgba(248,113,113,0.16)"
            }}>
              {isPositive ? "+" + summary.ratingDelta : summary.ratingDelta} Elo
            </span>
          </div>
          <div style={{ marginTop: 8, fontSize: 12, color: summary.rankTierColor, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em" }}>
            {summary.rankTierTitle} TIER
          </div>
        </div>

        {summary.playstyleTags && summary.playstyleTags.length > 0 && (
          <div style={{ marginBottom: 18 }}>
            <div style={{ fontSize: 11, color: "#94a3b8", font: '600 11px "DM Mono", monospace', marginBottom: 8 }}>
              MATCH PLAYSTYLE MATRIX
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {summary.playstyleTags.map(tag => (
                <span key={tag} style={{
                  padding: "5px 14px", borderRadius: 8, background: "rgba(99, 214, 173, 0.12)",
                  border: "1px solid rgba(99, 214, 173, 0.3)", color: "#63d6ad", fontSize: 12, fontWeight: 600
                }}>
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {summary.coachTip && (
          <div style={{
            background: "rgba(243, 189, 97, 0.08)", border: "1px solid rgba(243, 189, 97, 0.25)",
            borderRadius: 14, padding: 16, marginBottom: 20
          }}>
            <div style={{ fontSize: 11, color: "#f3bd61", font: '600 11px "DM Mono", monospace', marginBottom: 4, display: "flex", alignItems: "center" }}>
              <LightbulbIcon /> AI COACH INSIGHT
            </div>
            <p style={{ margin: 0, fontSize: 13, color: "#e2e8f0", lineHeight: 1.5 }}>
              "{summary.coachTip}"
            </p>
          </div>
        )}

        {summary.isAdmin && summary.matchId && (
          <div style={{ marginBottom: 20 }}>
            <Link to={"/whot/replay/" + encodeURIComponent(summary.matchId)} style={{
              display: "flex", alignItems: "center", justifyContent: "center", padding: 12, borderRadius: 10, textAlign: "center",
              border: "1px solid rgba(212, 175, 55, 0.5)", background: "rgba(212, 175, 55, 0.1)",
              color: "#f3bd61", textDecoration: "none", fontWeight: 700, fontSize: 12, font: '600 12px "DM Mono", monospace'
            }}>
              <AdminBoltIcon /> ADMIN GOD-MODE: EXTENDED DEEP ANALYSIS REPLAY
            </Link>
          </div>
        )}

        <div style={{ display: "flex", gap: 12, marginTop: 10 }}>
          <Link to="/whot/menu" onClick={onClose} style={{
            flex: 1, height: 46, display: "grid", placeItems: "center", textDecoration: "none",
            borderRadius: 10, border: "1px solid rgba(255,255,255,0.15)", color: "#a8b4ae", fontWeight: 600, fontSize: 13
          }}>
            Return to Menu
          </Link>
          <button type="button" onClick={onNextMatch} style={{
            flex: 1.5, height: 46, borderRadius: 10, border: "1px solid rgba(99, 214, 173, 0.5)",
            background: "#248260", color: "#fff", fontWeight: 700, fontSize: 13, cursor: "pointer",
            display: "flex", alignItems: "center", justifyContent: "center"
          }}>
            Next Match <ArrowRightIcon />
          </button>
        </div>
      </div>
    </div>
  );
}
