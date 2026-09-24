import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState, useEffect, useRef, useCallback } from 'react';
import numabbr from 'numabbr';
import { fetchFundamentals, fetchIncome, fetchValuation, } from './defeatbetaClient';
function KpiRing({ label, pct, display, color, loading }) {
    // Larger ring geometry so center text stays inside the arc
    const SIZE = 132;
    const CX = SIZE / 2;
    const CY = SIZE / 2;
    const STROKE = 10;
    const R = (SIZE / 2) - (STROKE / 2) - 4; // ~52
    const CIRC = 2 * Math.PI * R;
    const dash = loading ? 0 : Math.max(0, Math.min(1, pct / 100)) * CIRC;
    // Scale center text down for long values like "-100%" / "+24.5%"
    const raw = loading ? '…' : display;
    const textLen = String(raw).length;
    const fontSize = textLen >= 7 ? 16 : textLen >= 6 ? 18 : textLen >= 5 ? 20 : 22;
    return (_jsxs("div", { className: "kpi-ring-card", style: {
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            minWidth: SIZE + 8,
            overflow: 'hidden',
        }, children: [_jsxs("svg", { className: "kpi-ring-svg", width: SIZE, height: SIZE, viewBox: `0 0 ${SIZE} ${SIZE}`, "aria-label": `${label}: ${display}`, style: {
                    width: SIZE,
                    height: SIZE,
                    maxWidth: '100%',
                    overflow: 'visible',
                    flexShrink: 0,
                }, children: [_jsx("circle", { cx: CX, cy: CY, r: R, fill: "none", stroke: "rgba(255,255,255,0.06)", strokeWidth: STROKE }), _jsx("circle", { cx: CX, cy: CY, r: R, fill: "none", stroke: color, strokeWidth: STROKE, strokeLinecap: "round", strokeDasharray: CIRC, strokeDashoffset: CIRC - dash, transform: `rotate(-90 ${CX} ${CY})`, style: { transition: 'stroke-dashoffset 0.9s cubic-bezier(0.4,0,0.2,1)' } }), _jsx("text", { x: CX, y: CY, textAnchor: "middle", dominantBaseline: "central", fill: "white", fontSize: fontSize, fontWeight: 700, fontFamily: "'DM Mono', monospace", style: { userSelect: 'none' }, children: raw })] }), _jsx("span", { className: "kpi-ring-label", style: {
                    textAlign: 'center',
                    maxWidth: SIZE + 12,
                    lineHeight: 1.2,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                }, children: label })] }));
}
function Sparkline({ values, labels, color, height = 120 }) {
    const canvasRef = useRef(null);
    const containerRef = useRef(null);
    const draw = useCallback(() => {
        const canvas = canvasRef.current;
        if (!canvas || !values.length)
            return;
        const ctx = canvas.getContext('2d');
        if (!ctx)
            return;
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
        ctx.scale(dpr, dpr);
        const W = rect.width;
        const H = rect.height;
        const PAD = { top: 8, right: 8, bottom: 28, left: 60 };
        const cW = W - PAD.left - PAD.right;
        const cH = H - PAD.top - PAD.bottom;
        ctx.clearRect(0, 0, W, H);
        const min = Math.min(...values);
        const max = Math.max(...values);
        const range = max - min || 1;
        const toX = (i) => PAD.left + (i / Math.max(values.length - 1, 1)) * cW;
        const toY = (v) => PAD.top + cH - ((v - min) / range) * cH;
        // Grid
        ctx.font = `10px 'DM Mono', monospace`;
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        for (let i = 0; i <= 3; i++) {
            const v = min + (range / 3) * i;
            const y = toY(v);
            ctx.strokeStyle = 'rgba(255,255,255,0.04)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(PAD.left, y);
            ctx.lineTo(W - PAD.right, y);
            ctx.stroke();
            ctx.fillText(numabbr(v), PAD.left - 4, y + 3);
        }
        // X labels
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        for (let i = 0; i < values.length; i++) {
            ctx.fillText(labels[i] ?? '', toX(i), H - 6);
        }
        // Area fill
        const grad = ctx.createLinearGradient(0, PAD.top, 0, PAD.top + cH);
        grad.addColorStop(0, `${color}44`);
        grad.addColorStop(1, `${color}00`);
        ctx.beginPath();
        values.forEach((v, i) => {
            if (i === 0)
                ctx.moveTo(toX(i), toY(v));
            else
                ctx.lineTo(toX(i), toY(v));
        });
        ctx.lineTo(toX(values.length - 1), PAD.top + cH);
        ctx.lineTo(toX(0), PAD.top + cH);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
        // Line
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        values.forEach((v, i) => {
            if (i === 0)
                ctx.moveTo(toX(i), toY(v));
            else
                ctx.lineTo(toX(i), toY(v));
        });
        ctx.stroke();
        // Dots
        ctx.fillStyle = color;
        values.forEach((v, i) => {
            ctx.beginPath();
            ctx.arc(toX(i), toY(v), 3, 0, 2 * Math.PI);
            ctx.fill();
        });
    }, [values, labels, color]);
    useEffect(() => {
        draw();
    }, [draw]);
    useEffect(() => {
        const el = containerRef.current;
        if (!el)
            return;
        const ro = new ResizeObserver(draw);
        ro.observe(el);
        return () => ro.disconnect();
    }, [draw]);
    return (_jsx("div", { ref: containerRef, style: { width: '100%', height: `${height}px` }, children: _jsx("canvas", { ref: canvasRef, style: { width: '100%', height: '100%', display: 'block' } }) }));
}
/* ===========================
   DYNAMIC WORD CLOUD (Replaces static Workforce Themes)
   =========================== */
function DynamicWordCloud({ symbol }) {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        if (!symbol)
            return;
        setLoading(true);
        const envApiUrl = import.meta.env?.VITE_API_URL;
        const baseUrl = envApiUrl || '';
        fetch(`${baseUrl}/api/wordcloud/${symbol}`)
            .then((res) => res.json())
            .then((json) => {
            setData(json);
        })
            .catch((err) => console.error('Failed to load word cloud:', err))
            .finally(() => setLoading(false));
    }, [symbol]);
    // Map word weight (0.0 to 1.0) to visual styles
    const getWordStyle = (weight) => {
        const fontSize = Math.max(12, Math.min(30, 12 + weight * 18));
        let color = 'rgba(255, 255, 255, 0.7)';
        let fontWeight = 400;
        if (weight > 0.8) {
            color = '#ffffff';
            fontWeight = 700;
        }
        else if (weight > 0.5) {
            color = 'rgba(255, 255, 255, 0.9)';
            fontWeight = 600;
        }
        else if (weight > 0.25) {
            color = 'rgba(255, 255, 255, 0.65)';
        }
        else {
            color = 'rgba(255, 255, 255, 0.45)';
        }
        return { fontSize: `${fontSize}px`, color, fontWeight };
    };
    return (_jsxs("div", { className: "workforce-themes-card", style: { height: '100%', display: 'flex', flexDirection: 'column' }, children: [_jsxs("div", { style: { marginBottom: '8px' }, children: [_jsx("span", { style: {
                            fontSize: '0.6875rem',
                            letterSpacing: '0.08em',
                            textTransform: 'uppercase',
                            color: '#63d6ad',
                            fontWeight: 700,
                            display: 'block',
                        }, children: "NEWS & MARKET THEMES" }), _jsx("h4", { className: "info-section-title", style: { margin: 0 }, children: "Trending themes" })] }), _jsx("div", { style: {
                    flex: 1,
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignContent: 'center',
                    justifyContent: 'center',
                    alignItems: 'center',
                    gap: '6px 12px',
                    padding: '8px',
                    textAlign: 'center',
                    overflow: 'hidden',
                }, children: loading ? (_jsx("span", { style: { fontSize: '0.8125rem', color: 'rgba(255, 255, 255, 0.4)' }, children: "Analyzing market themes\u2026" })) : !data?.words?.length ? (_jsxs("span", { style: { fontSize: '0.8125rem', color: 'rgba(255, 255, 255, 0.4)' }, children: ["No recent news themes found for ", symbol, "."] })) : (data.words.slice(0, 15).map((item) => {
                    const style = getWordStyle(item.weight);
                    return (_jsx("span", { title: `${item.text}: ${item.value} mentions`, style: {
                            ...style,
                            fontFamily: "'Inter', sans-serif",
                            lineHeight: '1.2',
                            transition: 'transform 0.2s ease',
                            cursor: 'default',
                            userSelect: 'none',
                            textTransform: 'capitalize',
                        }, children: item.text.charAt(0).toUpperCase() + item.text.slice(1) }, item.text));
                })) })] }));
}
/* ===========================
   VALUATION TABLE
   =========================== */
function ValuationTable({ data }) {
    const rows = [
        { label: 'P/E Ratio', key: 'pe', fmt: (v) => v.toFixed(1) },
        { label: 'P/B Ratio', key: 'pb', fmt: (v) => v.toFixed(2) },
        { label: 'P/S Ratio', key: 'ps', fmt: (v) => v.toFixed(2) },
        { label: 'EV / EBITDA', key: 'ev_ebitda', fmt: (v) => v.toFixed(1) },
        { label: 'PEG Ratio', key: 'peg', fmt: (v) => v.toFixed(2) },
        { label: 'Enterprise Val', key: 'enterprise_value', fmt: (v) => `$${numabbr(v)}` },
    ];
    return (_jsx("div", { className: "valuation-table", children: rows.map(({ label, key, fmt }) => {
            const raw = data?.[key];
            const val = raw != null && typeof raw === 'number' && fmt
                ? fmt(raw)
                : raw != null
                    ? String(raw)
                    : '—';
            return (_jsxs("div", { className: "valuation-row", children: [_jsx("span", { className: "valuation-label", children: label }), _jsx("span", { className: "valuation-value", children: val })] }, label));
        }) }));
}
/* ===========================
   FINANCIAL SUMMARY
   =========================== */
function FinancialSummary({ fund, income }) {
    if (!fund && !income)
        return null;
    const parts = [];
    if (fund?.name)
        parts.push(`${fund.name} operates in the ${fund.sector ?? 'technology'} sector.`);
    if (fund?.profit_margin != null)
        parts.push(`Profit margin stands at ${(fund.profit_margin * 100).toFixed(1)}%, reflecting ${fund.profit_margin > 0.2 ? 'strong' : 'moderate'} pricing power.`);
    if (fund?.roe != null)
        parts.push(`Return on equity of ${(fund.roe * 100).toFixed(1)}% indicates ${fund.roe > 0.15 ? 'efficient' : 'below-average'} capital utilization.`);
    if (income?.revenue?.length) {
        const rev = income.revenue;
        const last = rev[rev.length - 1];
        const prev = rev[rev.length - 2];
        if (prev && last) {
            const g = ((last - prev) / Math.abs(prev)) * 100;
            parts.push(`Revenue grew ${g >= 0 ? '+' : ''}${g.toFixed(1)}% year-over-year to $${numabbr(last)}.`);
        }
    }
    if (!parts.length)
        return null;
    return (_jsxs("div", { className: "financial-summary-block", children: [_jsx("h4", { className: "info-section-title", children: "Financial Overview" }), _jsx("p", { className: "financial-summary-text", children: parts.join(' ') })] }));
}
/* ===========================
   MAIN COMPONENT
   =========================== */
function CompanyInfoView({ symbol, basicInfo }) {
    const [fund, setFund] = useState(null);
    const [income, setIncome] = useState(null);
    const [val, setVal] = useState(null);
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        setLoading(true);
        Promise.allSettled([
            fetchFundamentals(symbol),
            fetchIncome(symbol),
            fetchValuation(symbol),
        ]).then(([fundRes, incRes, valRes]) => {
            if (fundRes.status === 'fulfilled')
                setFund(fundRes.value);
            if (incRes.status === 'fulfilled')
                setIncome(incRes.value);
            if (valRes.status === 'fulfilled')
                setVal(valRes.value);
            setLoading(false);
        });
    }, [symbol]);
    /* ---- KPI ring data ---- */
    const revGrowth = fund?.revenue_growth_yoy ?? null;
    const epsGrowth = fund?.eps_growth_yoy ?? null;
    const margin = fund?.profit_margin ?? null;
    const roe = fund?.roe ?? null;
    const toRingPct = (v, max = 50) => v == null ? 0 : Math.max(0, Math.min(100, ((v * 100) / max) * 100));
    const kpis = [
        {
            label: 'Revenue Growth',
            pct: toRingPct(revGrowth, 50),
            display: revGrowth != null ? `${(revGrowth * 100).toFixed(1)}%` : '—',
            color: '#63d6ad',
        },
        {
            label: 'EPS Growth',
            pct: toRingPct(epsGrowth, 50),
            display: epsGrowth != null ? `${(epsGrowth * 100).toFixed(1)}%` : '—',
            color: '#7c6af7',
        },
        {
            label: 'Profit Margin',
            pct: margin != null ? Math.max(0, Math.min(100, margin * 100 * 2)) : 0,
            display: margin != null ? `${(margin * 100).toFixed(1)}%` : '—',
            color: '#f59e0b',
        },
        {
            label: 'ROE',
            pct: toRingPct(roe, 40),
            display: roe != null ? `${(roe * 100).toFixed(1)}%` : '—',
            color: '#38bdf8',
        },
    ];
    /* ---- Sparkline data ---- */
    const revValues = income?.revenue ?? [];
    const revLabels = income?.years ?? [];
    const niValues = income?.net_income ?? [];
    return (_jsxs("div", { className: "company-info-view", children: [_jsxs("div", { style: {
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                    gap: '20px',
                    alignItems: 'stretch',
                }, children: [_jsxs("section", { className: "info-section", style: { margin: 0 }, children: [_jsx("h4", { className: "info-section-title", children: "Growth Indicators (TTM)" }), _jsx("div", { className: "kpi-ring-grid", style: {
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(2, minmax(140px, 1fr))',
                                    gap: '16px 12px',
                                    alignItems: 'start',
                                    justifyItems: 'center',
                                    width: '100%',
                                    overflow: 'hidden',
                                }, children: kpis.map((k) => (_jsx(KpiRing, { ...k, loading: loading }, k.label))) })] }), _jsx("section", { className: "info-section", style: { margin: 0 }, children: _jsx(DynamicWordCloud, { symbol: symbol }) })] }), (revValues.length > 0 || loading) && (_jsxs("section", { className: "info-section", style: { marginTop: '20px' }, children: [_jsx("h4", { className: "info-section-title", children: "Annual Revenue" }), _jsx("div", { className: "stock-chart-container", style: { height: '160px', marginBottom: 0 }, children: loading ? (_jsx("div", { className: "chart-loading-overlay", children: _jsx("div", { className: "stock-spinner" }) })) : (_jsx(Sparkline, { values: revValues, labels: revLabels, color: "#63d6ad", height: 160 })) })] })), (niValues.length > 0 || loading) && (_jsxs("section", { className: "info-section", children: [_jsx("h4", { className: "info-section-title", children: "Net Profit Trend" }), _jsx("div", { className: "stock-chart-container", style: { height: '160px', marginBottom: 0 }, children: loading ? (_jsx("div", { className: "chart-loading-overlay", children: _jsx("div", { className: "stock-spinner" }) })) : (_jsx(Sparkline, { values: niValues, labels: revLabels, color: "#7c6af7", height: 160 })) })] })), _jsxs("section", { className: "info-section", children: [_jsx("h4", { className: "info-section-title", children: "Valuation Multiples" }), loading ? (_jsx("div", { style: { color: 'var(--text-muted)', fontSize: '0.8125rem' }, children: "Loading\u2026" })) : (_jsx(ValuationTable, { data: val }))] }), !loading && _jsx(FinancialSummary, { fund: fund, income: income }), !loading && !fund && basicInfo && (_jsxs("section", { className: "info-section", children: [_jsx("h4", { className: "info-section-title", children: "Company Profile" }), _jsx("div", { className: "valuation-table", children: Object.entries(basicInfo)
                            .slice(0, 10)
                            .map(([k, v]) => (_jsxs("div", { className: "valuation-row", children: [_jsx("span", { className: "valuation-label", children: k }), _jsx("span", { className: "valuation-value", children: typeof v === 'number' ? numabbr(v) : String(v ?? '—') })] }, k))) })] }))] }));
}
export default CompanyInfoView;
