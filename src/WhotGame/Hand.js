import { jsx as _jsx } from "react/jsx-runtime";
import Card from './Card';
import { isCardPlayable } from './whotDeck';
const Hand = ({ hand, topDiscard, activeSuit, pendingPenalty, penaltyType, isPlayerTurn, onPlayCard, }) => {
    return (_jsx("div", { className: "whot-hand-container", children: _jsx("div", { className: "whot-hand-fanned", children: hand.map((card, index) => {
                const playable = isPlayerTurn &&
                    isCardPlayable(card, topDiscard, activeSuit, pendingPenalty, penaltyType);
                return (_jsx("div", { className: `whot-card-wrapper ${playable ? 'playable' : 'not-playable'}`, style: { zIndex: index + 1 }, children: _jsx(Card, { card: card, isPlayable: playable, onClick: () => {
                            if (playable)
                                onPlayCard(card);
                        } }) }, card.id));
            }) }) }));
};
export default Hand;
