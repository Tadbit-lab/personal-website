import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState, useEffect } from 'react';
const SetupScreen = ({ initialMode, initialBotTiers, onBack, onStartGame, }) => {
    const [mode, setMode] = useState(initialMode);
    const [botTiers, setBotTiers] = useState(initialBotTiers);
    // Listen for Escape key to go back
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                onBack();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onBack]);
    const handleTierChange = (botName, tier) => {
        setBotTiers((prev) => ({ ...prev, [botName]: tier }));
    };
    return (_jsxs("div", { className: "whot-setup-card glass-panel", children: [_jsxs("div", { className: "whot-setup-header", children: [_jsxs("div", { className: "whot-setup-top-bar", children: [_jsxs("button", { type: "button", className: "whot-btn whot-back-btn", onClick: onBack, title: "Return without starting a new game (Esc)", children: [_jsx("svg", { width: "14", height: "14", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", children: _jsx("polyline", { points: "15 18 9 12 15 6" }) }), _jsx("span", { children: "Back" })] }), _jsx("h2", { children: "Whot Setup & Rules" })] }), _jsx("p", { className: "whot-tagline", children: "54 cards. No mercy. Whot!" })] }), _jsxs("div", { className: "whot-setup-section", children: [_jsx("h3", { children: "Game Mode" }), _jsxs("div", { className: "whot-mode-toggle-group", children: [_jsxs("button", { type: "button", className: `whot-mode-choice-btn glass-panel ${mode === 'standard' ? 'selected glass-panel--pressed' : ''}`, onClick: () => setMode('standard'), children: [_jsx("span", { className: "whot-mode-choice-title", children: "Standard Mode" }), _jsx("span", { className: "whot-mode-choice-desc", children: "Classic Whot rules. Automatic play validation. Casual play." })] }), _jsxs("button", { type: "button", className: `whot-mode-choice-btn glass-panel ${mode === 'brutality' ? 'selected brutality glass-panel--pressed' : ''}`, onClick: () => setMode('brutality'), children: [_jsx("span", { className: "whot-mode-choice-title", style: { color: mode === 'brutality' ? 'var(--red)' : undefined }, children: "Brutality Mode" }), _jsx("span", { className: "whot-mode-choice-desc", children: "Five-second challenge window per play. Catch illegal plays to force pickup of entire discard pile, or draw 2 on false challenge." })] })] })] }), _jsxs("div", { className: "whot-setup-section", children: [_jsx("h3", { children: "Opponent Intelligence" }), _jsx("div", { className: "whot-bot-tiers-list", children: Object.entries(botTiers).map(([name, tier]) => (_jsxs("div", { className: "whot-bot-tier-row glass-panel", children: [_jsx("span", { className: "whot-bot-name", children: name }), _jsxs("select", { className: "whot-tier-select", value: tier, onChange: (e) => handleTierChange(name, e.target.value), children: [_jsx("option", { value: "chill", children: "Chill (Casual)" }), _jsx("option", { value: "sharp", children: "Sharp (Tactical)" }), _jsx("option", { value: "ruthless", children: "Ruthless (Aggressive)" })] })] }, name))) })] }), _jsxs("div", { className: "whot-setup-actions", children: [_jsx("button", { type: "button", className: "whot-btn", onClick: onBack, style: { flex: 1, justifyContent: 'center' }, children: "Cancel" }), _jsx("button", { type: "button", className: "whot-btn primary", onClick: () => onStartGame(mode, botTiers), style: { flex: 2, padding: '12px 24px', fontSize: '0.9375rem', justifyContent: 'center' }, children: "Deal Cards & Start Game" })] })] }));
};
export default SetupScreen;
