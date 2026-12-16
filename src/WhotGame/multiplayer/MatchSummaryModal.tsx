import { useEffect } from "react";
import { Link } from "react-router-dom";
import type { MatchTurningPoint, ServerMoveGrade } from "./GameSocket";
import { playMatchResult } from "../audio/soundEngine";

export interface MatchSummaryData {
  matchId?: string | null;
  oldRating: number;
  newRating: number;
  ratingDelta: number;
  rankTierTitle: string;
  rankTierColor: string;
  accuracy?: number;
  breakdown?: Partial<Record<ServerMoveGrade, number>>;
  turningPoints?: MatchTurningPoint[];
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

const GRADE_PILLS: Array<{ key: ServerMoveGrade; label: string; color: string }> = [
  { key: "great", label: "Great", color: "#34d399" },
  { key: "best", label: "Best", color: "#63d6ad" },
  { key: "good", label: "Good", color: "#93c5fd" },
  { key: "forced", label: "Forced", color: "#94a3b8" },
  { key: "inaccuracy", label: "Inacc.", color: "#f59e0b" },
  { key: "blunder", label: "Blunder", color: "#f87171" },
];

export default function MatchSummaryModal({ summary, onNextMatch, onClose }: MatchSummaryModalProps) {
  useEffect(() => { playMatchResult(summary.isWinner) }, [summary.isWinner]);
  const isPositive = summary.ratingDelta >= 0;
  const breakdown = summary.breakdown || {};
  const turningPoints = summary.turningPoints || [];

  return (
    <div className="whot-modal-backdrop" style={{
      position: "fixed", inset: 0, zIndex: 9999,
      background: "rgba(5, 12, 10, 0.88)", backdropFilter: "blur(16px)",
      display: "grid", placeItems: "center", padding: 20, overflowY: "auto"
    }}>
      <div className="whot-modal-card" style={{
        width: "min(100%, 560px)", background: "linear-gradient(145deg, rgba(20, 35, 30, 0.95), rgba(10, 20, 17, 0.98))",
        border: "1px solid rgba(99, 214, 173, 0.35)", borderRadius: 22, padding: 26,
        boxShadow: "0 30px 90px rgba(0,0,0,0.85)", color: "#f2f0e9", fontFamily: '"Manrope", sans-serif'
      }}>
        <div style={{ textAlign: "center", marginBottom: 18 }}>
          <span style={{ color: "#63d6ad", font: '600 11px "DM Mono", monospace', letterSpacing: "0.14em" }}>
            MATCH COMPLETE · POST-GAME ANALYSIS
          </span>
          <h2 style={{ margin: "6px 0 0", fontSize: 28, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>
            {summary.isWinner && <TrophyIcon />}
            {summary.isWinner ? "VICTORY" : "MATCH ENDED"}
          </h2>
        </div>

        <div style={{
          display: "grid", gridTemplateColumns: typeof summary.accuracy === "number" ? "1.4fr 1fr" : "1fr", gap: 12,
          marginBottom: 18
        }}>
          <div style={{
            background: "rgba(0,0,0,0.4)", border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: 14, padding: 16, textAlign: "center"
          }}>
            <div style={{ fontSize: 10, color: "#94a3b8", font: '600 10px "DM Mono", monospace', marginBottom: 6 }}>
              RATING ADJUSTMENT
            </div>
            <div style={{ fontSize: 20, fontWeight: 800, fontFamily: '"DM Mono", monospace' }}>
              <span>{summary.oldRating}</span>
              <span style={{ color: "#64748b", margin: "0 6px" }}>→</span>
              <span style={{ color: summary.rankTierColor }}>{summary.newRating}</span>
              <span style={{
                display: "inline-block", marginLeft: 8, padding: "2px 8px", borderRadius: 8, fontSize: 13,
                color: isPositive ? "#34d399" : "#f87171",
                background: isPositive ? "rgba(52,211,153,0.16)" : "rgba(248,113,113,0.16)"
              }}>
                {isPositive ? "+" + summary.ratingDelta : summary.ratingDelta}
              </span>
            </div>
            <div style={{ marginTop: 6, fontSize: 11, color: summary.rankTierColor, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em" }}>
              {summary.rankTierTitle} TIER
            </div>
          </div>

          {typeof summary.accuracy === "number" && (
            <div style={{
              background: "rgba(0,0,0,0.4)", border: "1px solid rgba(99, 214, 173, 0.25)",
              borderRadius: 14, padding: 16, textAlign: "center", display: "grid", placeItems: "center"
            }}>
              <div style={{ fontSize: 10, color: "#94a3b8", font: '600 10px "DM Mono", monospace' }}>
                MOVE ACCURACY
              </div>
              <div style={{ fontSize: 28, fontWeight: 800, color: summary.accuracy >= 80 ? "#34d399" : summary.accuracy >= 60 ? "#f59e0b" : "#f87171", fontFamily: '"DM Mono", monospace' }}>
                {summary.accuracy}%
              </div>
            </div>
          )}
        </div>

        {Object.keys(breakdown).length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 11, color: "#94a3b8", font: '600 11px "DM Mono", monospace', marginBottom: 8 }}>
              MOVE GRADE BREAKDOWN
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(6, minmax(0, 1fr))", gap: 6 }}>
              {GRADE_PILLS.map(({ key, label, color }) => (
                <div key={key} style={{
                  padding: "6px 4px", borderRadius: 8, textAlign: "center",
                  background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)"
                }}>
                  <strong style={{ display: "block", fontSize: 14, color, fontFamily: '"DM Mono", monospace' }}>
                    {breakdown[key] ?? 0}
                  </strong>
                  <span style={{ fontSize: 10, color: "#94a3b8" }}>{label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {summary.playstyleTags && summary.playstyleTags.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 11, color: "#94a3b8", font: '600 11px "DM Mono", monospace', marginBottom: 8 }}>
              MATCH PLAYSTYLE MATRIX
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {summary.playstyleTags.map(tag => (
                <span key={tag} style={{
                  padding: "5px 12px", borderRadius: 8, background: "rgba(99, 214, 173, 0.12)",
                  border: "1px solid rgba(99, 214, 173, 0.3)", color: "#63d6ad", fontSize: 12, fontWeight: 600
                }}>
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {turningPoints.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 11, color: "#94a3b8", font: '600 11px "DM Mono", monospace', marginBottom: 8 }}>
              KEY TURNING POINTS
            </div>
            <div style={{ display: "grid", gap: 6 }}>
              {turningPoints.map((tp) => {
                const delta = tp.winProbDelta ?? 0;
                const up = delta >= 0;
                const content = (
                  <div style={{
                    display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8,
                    padding: "8px 10px", borderRadius: 9, background: "rgba(255,255,255,0.04)",
                    border: "1px solid rgba(255,255,255,0.08)", fontSize: 12, color: "#e2e8f0"
                  }}>
                    <span>
                      <strong style={{ color: "#63d6ad", fontFamily: '"DM Mono", monospace' }}>T{tp.turnIndex}</strong> · {tp.actorName}: {tp.reason || tp.actionType.replaceAll("_", " ")}
                    </span>
                    <span style={{ color: up ? "#34d399" : "#f87171", fontWeight: 700, fontFamily: '"DM Mono", monospace', whiteSpace: "nowrap" }}>
                      {up ? "+" + delta : delta}%
                    </span>
                  </div>
                );
                return summary.matchId ? (
                  <Link key={tp.turnIndex} to={`/whot/replay/${encodeURIComponent(summary.matchId)}?turn=${tp.turnIndex}`} style={{ textDecoration: "none" }}>
                    {content}
                  </Link>
                ) : (
                  <div key={tp.turnIndex}>{content}</div>
                );
              })}
            </div>
          </div>
        )}

        {summary.coachTip && (
          <div style={{
            background: "rgba(243, 189, 97, 0.08)", border: "1px solid rgba(243, 189, 97, 0.25)",
            borderRadius: 14, padding: 14, marginBottom: 16
          }}>
            <div style={{ fontSize: 11, color: "#f3bd61", font: '600 11px "DM Mono", monospace', marginBottom: 4, display: "flex", alignItems: "center" }}>
              <LightbulbIcon /> AI COACH INSIGHT
            </div>
            <p style={{ margin: 0, fontSize: 13, color: "#e2e8f0", lineHeight: 1.5 }}>
              "{summary.coachTip}"
            </p>
          </div>
        )}

        {summary.matchId && (
          <div style={{ marginBottom: 14 }}>
            <Link to={`/whot/replay/${encodeURIComponent(summary.matchId)}`} style={{
              display: "flex", alignItems: "center", justifyContent: "center", padding: 11, borderRadius: 10, textAlign: "center",
              border: summary.isAdmin ? "1px solid rgba(212, 175, 55, 0.5)" : "1px solid rgba(99, 214, 173, 0.45)",
              background: summary.isAdmin ? "rgba(212, 175, 55, 0.1)" : "rgba(99, 214, 173, 0.1)",
              color: summary.isAdmin ? "#f3bd61" : "#63d6ad", textDecoration: "none", fontWeight: 700, fontSize: 12, font: '600 12px "DM Mono", monospace'
            }}>
              {summary.isAdmin ? <><AdminBoltIcon /> ADMIN GOD-MODE: WATCH FULL REPLAY</> : "WATCH MATCH REPLAY & ANALYSIS"}
            </Link>
          </div>
        )}

        <div style={{ display: "flex", gap: 12, marginTop: 6 }}>
          <Link to="/whot/menu" onClick={onClose} style={{
            flex: 1, height: 44, display: "grid", placeItems: "center", textDecoration: "none",
            borderRadius: 10, border: "1px solid rgba(255,255,255,0.15)", color: "#a8b4ae", fontWeight: 600, fontSize: 13
          }}>
            Return to Menu
          </Link>
          <button type="button" onClick={onNextMatch} style={{
            flex: 1.5, height: 44, borderRadius: 10, border: "1px solid rgba(99, 214, 173, 0.5)",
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
