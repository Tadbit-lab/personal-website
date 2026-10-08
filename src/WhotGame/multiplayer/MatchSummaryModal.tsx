import { Link } from 'react-router-dom';

export interface MatchSummaryData {
  oldRating: number;
  newRating: number;
  ratingDelta: number;
  rankTierTitle: string;
  rankTierColor: string;
  playstyleTags: string[];
  coachTip: string;
  unlockedAchievements: string[];
  isWinner: boolean;
}

export interface MatchSummaryModalProps {
  summary: MatchSummaryData;
  onNextMatch: () => void;
  onClose: () => void;
}

export default function MatchSummaryModal({ summary, onNextMatch, onClose }: MatchSummaryModalProps) {
  const isPositive = summary.ratingDelta >= 0;

  return (
    <div className="whot-modal-backdrop" style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      background: 'rgba(5, 12, 10, 0.88)', backdropFilter: 'blur(16px)',
      display: 'grid', placeItems: 'center', padding: 20
    }}>
      <div className="whot-modal-card" style={{
        width: 'min(100%, 520px)', background: 'linear-gradient(145deg, rgba(20, 35, 30, 0.95), rgba(10, 20, 17, 0.98))',
        border: '1px solid rgba(99, 214, 173, 0.35)', borderRadius: 22, padding: 28,
        boxShadow: '0 30px 90px rgba(0,0,0,0.85)', color: '#f2f0e9', fontFamily: '"Manrope", sans-serif'
      }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: 22 }}>
          <span style={{ color: '#63d6ad', font: '600 11px "DM Mono", monospace', letterSpacing: '0.14em' }}>
            MATCH COMPLETE · RANKED PLAY
          </span>
          <h2 style={{ margin: '6px 0 0', fontSize: 30, fontWeight: 800 }}>
            {summary.isWinner ? '🏆 VICTORY!' : 'MATCH ENDED'}
          </h2>
        </div>

        {/* Rating Adjustment Box */}
        <div style={{
          background: 'rgba(0,0,0,0.4)', border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: 16, padding: 20, textAlign: 'center', marginBottom: 20
        }}>
          <div style={{ fontSize: 11, color: '#94a3b8', font: '600 11px "DM Mono", monospace', marginBottom: 6 }}>
            RATING ADJUSTMENT
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, fontFamily: '"DM Mono", monospace' }}>
            <span>{summary.oldRating}</span>
            <span style={{ color: '#64748b', margin: '0 12px' }}>➔</span>
            <span style={{ color: summary.rankTierColor }}>{summary.newRating}</span>
            <span style={{
              marginLeft: 12, padding: '3px 10px', borderRadius: 8, fontSize: 15,
              color: isPositive ? '#34d399' : '#f87171',
              background: isPositive ? 'rgba(52,211,153,0.16)' : 'rgba(248,113,113,0.16)'
            }}>
              {isPositive ? `+${summary.ratingDelta}` : summary.ratingDelta} Elo
            </span>
          </div>
          <div style={{ marginTop: 8, fontSize: 12, color: summary.rankTierColor, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
            {summary.rankTierTitle} TIER
          </div>
        </div>

        {/* Playstyle Matrix */}
        {summary.playstyleTags && summary.playstyleTags.length > 0 && (
          <div style={{ marginBottom: 18 }}>
            <div style={{ fontSize: 11, color: '#94a3b8', font: '600 11px "DM Mono", monospace', marginBottom: 8 }}>
              MATCH PLAYSTYLE MATRIX
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {summary.playstyleTags.map(tag => (
                <span key={tag} style={{
                  padding: '5px 14px', borderRadius: 8, background: 'rgba(99, 214, 173, 0.12)',
                  border: '1px solid rgba(99, 214, 173, 0.3)', color: '#63d6ad', fontSize: 12, fontWeight: 600
                }}>
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* AI Coach Tip */}
        {summary.coachTip && (
          <div style={{
            background: 'rgba(243, 189, 97, 0.08)', border: '1px solid rgba(243, 189, 97, 0.25)',
            borderRadius: 14, padding: 16, marginBottom: 20
          }}>
            <div style={{ fontSize: 11, color: '#f3bd61', font: '600 11px "DM Mono", monospace', marginBottom: 4 }}>
              💡 AI COACH INSIGHT
            </div>
            <p style={{ margin: 0, fontSize: 13, color: '#e2e8f0', lineHeight: 1.5 }}>
              "{summary.coachTip}"
            </p>
          </div>
        )}

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
          <Link to="/whot/menu" onClick={onClose} style={{
            flex: 1, height: 46, display: 'grid', placeItems: 'center', textDecoration: 'none',
            borderRadius: 10, border: '1px solid rgba(255,255,255,0.15)', color: '#a8b4ae', fontWeight: 600, fontSize: 13
          }}>
            Return to Menu
          </Link>
          <button type="button" onClick={onNextMatch} style={{
            flex: 1.5, height: 46, borderRadius: 10, border: '1px solid rgba(99, 214, 173, 0.5)',
            background: '#248260', color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer'
          }}>
            Next Match ➔
          </button>
        </div>
      </div>
    </div>
  );
}
