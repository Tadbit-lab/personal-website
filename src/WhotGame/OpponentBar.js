import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
export const OpponentSeat = ({ player, isCurrentTurn, className = '', thought }) => {
    const cardCount = player.hand.length;
    const tier = player.botTier || 'chill';
    const eliminated = cardCount === 0;
    const status = eliminated ? 'ELIMINATED' : isCurrentTurn ? 'THINKING...' : 'PLAYING...';
    const stackCount = Math.min(Math.max(cardCount, 3), 6);
    return (_jsxs("div", { className: `whot-opponent-seat glass-panel ${isCurrentTurn ? 'active-turn' : ''} ${eliminated ? 'eliminated' : ''} ${className}`, children: [thought && !eliminated && _jsx("div", { className: "whot-opponent-thought", children: thought }), _jsxs("div", { className: "whot-opponent-header", children: [_jsx("span", { children: player.name }), _jsx("span", { className: `whot-bot-tier-tag ${tier}`, children: tier })] }), _jsx("div", { className: "whot-opponent-hand-preview", children: _jsx("div", { className: "whot-opponent-stack", children: Array.from({ length: stackCount }).map((_, i) => (_jsx("div", { className: `whot-card-mini-back whot-card-mini-back-${i}` }, i))) }) }), _jsxs("div", { className: "whot-opponent-badge", children: [cardCount, " ", cardCount === 1 ? 'card' : 'cards'] }), _jsxs("span", { className: `whot-opponent-status ${eliminated ? 'eliminated' : isCurrentTurn ? 'thinking' : ''}`, children: [_jsx("span", { className: "whot-status-dot" }), status] }), eliminated ? (_jsx("span", { className: "whot-eliminated-badge", children: "ELIMINATED - 1ST PLACE" })) : cardCount === 1 ? (_jsx("span", { className: "whot-last-card-flag", children: "LAST CARD!" })) : null] }));
};
const OpponentBar = ({ opponents, currentTurnIndex, allPlayers, botThoughts = {} }) => {
    return (_jsx("div", { className: "whot-opponents-row-mobile", children: opponents.map((opponent) => {
            const playerIndex = allPlayers.findIndex((p) => p.id === opponent.id);
            const isCurrentTurn = playerIndex === currentTurnIndex;
            return (_jsx(OpponentSeat, { player: opponent, isCurrentTurn: isCurrentTurn, thought: botThoughts[opponent.id] }, opponent.id));
        }) }));
};
export default OpponentBar;
