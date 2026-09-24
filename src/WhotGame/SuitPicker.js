import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { ShapeIcon } from './Card';
const SUITS = ['circles', 'crosses', 'squares', 'triangles', 'stars'];
const SuitPicker = ({ isOpen, onSelectSuit }) => {
    if (!isOpen)
        return null;
    return (_jsx("div", { className: "whot-modal-backdrop", children: _jsxs("div", { className: "whot-modal-card glass-panel", children: [_jsx("h2", { children: "WHOT! Choose Next Suit" }), _jsx("p", { children: "You played a 20. Select the required suit for the next player:" }), _jsx("div", { className: "whot-suit-picker-grid", children: SUITS.map((suit) => (_jsxs("button", { type: "button", className: "whot-suit-choice-btn glass-panel", onClick: () => onSelectSuit(suit), children: [_jsx(ShapeIcon, { suit: suit, size: 24 }), _jsx("span", { children: suit })] }, suit))) })] }) }));
};
export default SuitPicker;
