import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import Card from './Card';
import { isCardPlayable } from './whotDeck';
const Hand = ({ hand, topDiscard, activeSuit, pendingPenalty, penaltyType, isPlayerTurn, onPlayCard, selectedCardId, onSelectCard, }) => {
    return (_jsxs("div", { className: "whot-hand-container", children: [_jsx("div", { className: "whot-hand-fanned", children: hand.map((card, index) => {
                    const playable = isPlayerTurn &&
                        isCardPlayable(card, topDiscard, activeSuit, pendingPenalty, penaltyType);
                    return (_jsx("div", { className: `whot-card-wrapper ${playable ? 'playable' : 'not-playable'} ${selectedCardId === card.id ? 'selected' : ''}`, style: { zIndex: index + 1 }, onClick: () => {
                            if (selectedCardId === card.id && playable) {
                                onPlayCard(card);
                                onSelectCard(null);
                            }
                            else {
                                onSelectCard(card.id);
                            }
                        }, onTouchStart: (event) => {
                            event.preventDefault();
                            if (selectedCardId === card.id && playable) {
                                onPlayCard(card);
                                onSelectCard(null);
                            }
                            else {
                                onSelectCard(card.id);
                            }
                        }, children: _jsx(Card, { card: card, isPlayable: playable, className: selectedCardId === card.id ? 'selected' : '' }) }, card.id));
                }) }), _jsx("span", { className: "taps-hint", children: "Tap a card to select, then tap it again to play" })] }));
};
export default Hand;
