import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
export function ShapeIcon({ suit, size = 12 }) {
    if (suit === 'circles') {
        return _jsx("span", { className: "shape-pip shape-circle", style: { width: size, height: size } });
    }
    if (suit === 'squares') {
        return _jsx("span", { className: "shape-pip shape-square", style: { width: size, height: size } });
    }
    if (suit === 'triangles') {
        return _jsx("span", { className: "shape-pip shape-triangle", style: { width: size + 2, height: size } });
    }
    if (suit === 'crosses') {
        return _jsx("span", { className: "shape-pip shape-cross", style: { width: size, height: size } });
    }
    if (suit === 'stars') {
        return (_jsx("svg", { className: "shape-pip shape-star", style: { width: size + 2, height: size + 2 }, viewBox: "0 0 24 24", children: _jsx("polygon", { points: "12,2 15,9 22,9 17,14 19,21 12,17 5,21 7,14 2,9 9,9" }) }));
    }
    return null;
}
const Card = ({ card, onClick, isPlayable = true, className = '', style }) => {
    const isWild = card.isWild || card.value === 20;
    const renderBody = () => {
        if (isWild) {
            return (_jsxs("div", { className: "whot-wild-center", children: [_jsx("span", { className: "whot-wild-wordmark", children: "20" }), _jsx("span", { className: "whot-wild-sub", children: "WHOT" })] }));
        }
        if (card.isAction) {
            return (_jsxs("div", { className: "whot-action-center", children: [_jsx(ShapeIcon, { suit: card.suit, size: 20 }), _jsx("span", { className: "whot-action-title", children: card.label })] }));
        }
        // Numbered non-action cards: Pip Grid
        const pipCount = card.value;
        const pips = Array.from({ length: pipCount }).map((_, i) => (_jsx(ShapeIcon, { suit: card.suit, size: 11 }, i)));
        return _jsx("div", { className: `whot-pip-grid count-${pipCount}`, children: pips });
    };
    return (_jsxs("div", { className: `whot-card ${isWild ? 'is-wild' : ''} ${className}`, onClick: isPlayable ? onClick : undefined, style: style, children: [_jsxs("div", { className: "whot-card-corner top-left", children: [_jsx("span", { children: card.value }), _jsx(ShapeIcon, { suit: card.suit, size: 7 })] }), _jsx("div", { className: "whot-card-body", children: renderBody() }), _jsxs("div", { className: "whot-card-corner bottom-right", children: [_jsx("span", { children: card.value }), _jsx(ShapeIcon, { suit: card.suit, size: 7 })] })] }));
};
export default Card;
