import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
const CHALLENGE_DURATION_SECONDS = 5;
const ChallengeWindow = ({ pendingPlay, onChallenge, onTimeout, playerName, }) => {
    const [secondsRemaining, setSecondsRemaining] = useState(CHALLENGE_DURATION_SECONDS);
    useEffect(() => {
        setSecondsRemaining(CHALLENGE_DURATION_SECONDS);
        const startTime = Date.now();
        const interval = setInterval(() => {
            const elapsed = Math.floor((Date.now() - startTime) / 1000);
            const remaining = Math.max(0, CHALLENGE_DURATION_SECONDS - elapsed);
            setSecondsRemaining(remaining);
            if (remaining <= 0) {
                clearInterval(interval);
                onTimeout();
            }
        }, 200);
        return () => clearInterval(interval);
    }, [pendingPlay.timestamp, onTimeout]);
    return (_jsxs("div", { className: "whot-challenge-bar", children: [_jsxs("div", { className: "whot-challenge-countdown", children: [_jsx("div", { className: "whot-countdown-ring", children: _jsx("span", { children: secondsRemaining }) }), _jsxs("span", { children: ["Reviewing ", playerName, "'s play: ", pendingPlay.card.value, " of ", pendingPlay.card.suit.toUpperCase()] })] }), _jsx("button", { type: "button", className: "whot-challenge-btn", onClick: onChallenge, children: "Challenge Play" })] }));
};
export default ChallengeWindow;
