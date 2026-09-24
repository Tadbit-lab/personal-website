import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
const RulesModal = ({ isOpen, onClose }) => {
    if (!isOpen)
        return null;
    return (_jsx("div", { className: "whot-modal-backdrop", onClick: onClose, children: _jsxs("div", { className: "whot-modal-card glass-panel", onClick: (e) => e.stopPropagation(), children: [_jsx("h2", { children: "How to Play Whot" }), _jsxs("div", { className: "whot-rules-text glass-panel", children: [_jsx("p", { children: "Match the active card on the table by suit (Circle, Triangle, Cross, Square, Star) or by number." }), _jsx("p", { children: "Action cards trigger special effects: 1 (Hold On), 2 (Pick Two), 5 (Pick Three), 8 (Suspension), 14 (General Market), and 20 (Wild Whot to choose any suit)." }), _jsx("p", { children: "When holding two cards, you must call \u201CLast Card\u201D before making your play to avoid a market draw penalty." }), _jsx("p", { children: "First player to empty their hand wins the game (Check Up)." })] }), _jsx("button", { type: "button", className: "whot-btn primary", onClick: onClose, style: { marginTop: 12, justifyContent: 'center' }, children: "Got It" })] }) }));
};
export default RulesModal;
