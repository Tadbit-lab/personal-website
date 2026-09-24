import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import BettingTable from '../components/BettingTable';
import { init as initDiceRoller, rollTwo } from '../dice/DiceRoller';
import '../CrapsGame/CrapsGame.css';
function Craps() {
    const [dice, setDice] = useState([3, 4]);
    const [rolling, setRolling] = useState(false);
    const [phase, setPhase] = useState('comeout');
    const [point, setPoint] = useState(null);
    const [balance, setBalance] = useState(1000);
    const [bet, setBet] = useState('pass');
    const [amount, setAmount] = useState(25);
    const [message, setMessage] = useState('Place a wager to begin the come-out roll.');
    const [diceReady, setDiceReady] = useState(false);
    const [showRules, setShowRules] = useState(false);
    const audio = useRef({});
    const soundBase = `${import.meta.env.BASE_URL}sounds/`;
    // Synchronous locks to prevent double-fire bugs
    const isRollingActive = useRef(false);
    const welcomePlayed = useRef(false);
    useEffect(() => {
        // 1. Preload audio
        ;
        ['dice-roll', 'dice-hit', 'win', 'lose', 'welcome', 'chip'].forEach((name) => {
            const sound = new Audio(`${soundBase}${name}.mp3`);
            sound.preload = 'auto';
            audio.current[name] = sound;
        });
        // Play welcome once (guards against React Strict Mode double-mount)
        if (!welcomePlayed.current && audio.current['welcome']) {
            audio.current['welcome'].play().catch(() => undefined);
            welcomePlayed.current = true;
        }
        // 2. Initialize 3D dice container after layout settles
        let isMounted = true;
        async function setupDice() {
            try {
                await new Promise((resolve) => setTimeout(resolve, 150));
                await initDiceRoller('#dice-container');
                if (isMounted) {
                    setDiceReady(true);
                }
            }
            catch (err) {
                console.error('3D Dice Box failed to initialize:', err);
                if (isMounted)
                    setDiceReady(true);
            }
        }
        setupDice();
        return () => {
            isMounted = false;
        };
    }, [soundBase]);
    const play = (name) => {
        const sound = audio.current[name];
        if (sound) {
            sound.currentTime = 0;
            void sound.play().catch(() => undefined);
        }
    };
    const roll = async () => {
        if (isRollingActive.current || rolling || balance < amount)
            return;
        isRollingActive.current = true;
        setRolling(true);
        play('dice-roll');
        const d1 = Math.floor(Math.random() * 6) + 1;
        const d2 = Math.floor(Math.random() * 6) + 1;
        const next = [d1, d2];
        try {
            await rollTwo(d1, d2, '#dice-container');
        }
        catch (err) {
            console.warn('3D roll animation error:', err);
        }
        const total = next[0] + next[1];
        setDice(next);
        play('dice-hit');
        let won = null;
        let text = `Rolled ${total}.`;
        let payoutMultiplier = 1;
        // 1. FIELD BET (Fixed: includes 2 & 12, both pay 2:1)
        if (bet === 'field') {
            if ([2, 12].includes(total)) {
                won = true;
                payoutMultiplier = 2;
            }
            else if ([3, 4, 9, 10, 11].includes(total)) {
                won = true;
            }
            else {
                won = false;
            }
        }
        // 2. PLACE BETS (Fixed: stays active until 7)
        else if (bet === 'place6' || bet === 'place8') {
            const target = Number(bet.slice(-1));
            if (total === target) {
                won = true;
            }
            else if (total === 7) {
                won = false;
                setPhase('comeout');
                setPoint(null);
            }
            else {
                won = null;
                text = `Rolled ${total}. Place bet on ${target} remains active.`;
            }
        }
        // 3. COME-OUT PHASE
        else if (phase === 'comeout') {
            if ([7, 11].includes(total)) {
                won = bet === 'pass';
            }
            else if ([2, 3].includes(total)) {
                won = bet === 'dontpass';
            }
            else if (total === 12) {
                if (bet === 'pass') {
                    won = false;
                }
                else {
                    won = null;
                    text = `Rolled 12. Don't Pass pushes (tie). Bet returned.`;
                }
            }
            else {
                setPoint(total);
                setPhase('point');
                text = `Point is ${total}. Roll it again before seven.`;
            }
        }
        // 4. POINT PHASE
        else if (total === point || total === 7) {
            won = total === point ? bet === 'pass' : bet === 'dontpass';
            setPhase('comeout');
            setPoint(null);
            text = total === 7 ? 'Seven out.' : `Point ${total} hit.`;
        }
        else {
            text = `Rolled ${total}. Point remains ${point}.`;
        }
        if (won === true) {
            const winnings = amount * payoutMultiplier;
            setBalance((value) => value + winnings);
            play('win');
            text += payoutMultiplier > 1 ? ` You win DOUBLE ($${winnings})!` : ' You win.';
        }
        else if (won === false) {
            setBalance((value) => value - amount);
            play('lose');
            text += ' Wager lost.';
        }
        setMessage(text);
        setRolling(false);
        isRollingActive.current = false;
    };
    return (_jsxs("main", { className: "craps-page page-image", style: { backgroundImage: `url('${import.meta.env.BASE_URL}images/julian-paefgen-uxU_jyu9e7U-unsplash.jpg')` }, children: [_jsx("div", { className: "image-overlay" }), _jsxs("header", { className: "product-nav product-nav-overlay", children: [_jsx(Link, { to: "/", className: "brand", children: "PERSONAL SYSTEMS" }), _jsxs("nav", { children: [_jsx(Link, { className: "current", to: "/craps", children: "Craps" }), _jsx(Link, { to: "/dashboard", children: "Dashboard" })] }), _jsx("span", { className: "status-badge", children: "TABLE 04" })] }), _jsxs("section", { className: "craps-layout-new", children: [_jsxs("div", { className: "craps-main-new", children: [_jsxs("div", { className: "table-header", children: [_jsxs("div", { children: [_jsx("p", { className: "eyebrow", children: "LIVE TABLE / PASS LINE" }), _jsx("h1", { children: "Computerized Craps" })] }), _jsxs("div", { className: "table-header-rules-group", children: [_jsx("button", { type: "button", onClick: () => setShowRules(true), className: "rules-button", children: "\u24D8 How to Play" }), _jsxs("div", { className: "point-display", children: [_jsx("small", { children: "POINT" }), _jsx("strong", { children: point ?? 'OFF' })] })] })] }), _jsxs("div", { className: "felt-table", style: {
                                    position: 'relative',
                                    backgroundColor: 'rgba(6, 19, 16, .72)',
                                    backgroundImage: `url('${import.meta.env.BASE_URL}images/dice-on-craps-table-2260559.jpg')`,
                                    backgroundBlendMode: 'multiply',
                                }, children: [_jsxs("div", { className: "roll-status", children: [_jsx("span", { className: rolling ? 'pulse-dot' : 'live-dot' }), rolling ? 'Rolling dice' : phase === 'point' ? `Point ${point}` : 'Come-out roll'] }), _jsx("div", { id: "dice-container", className: "dice-container-felt" }), _jsx("p", { className: `game-message${message.toLowerCase().includes('win')
                                            ? ' win-message'
                                            : message.toLowerCase().includes('lost')
                                                ? ' lose-message'
                                                : ''}`, role: "status", children: message }), _jsxs("button", { className: "roll-button", type: "button", onClick: roll, disabled: rolling || balance < amount || !diceReady, children: [rolling ? 'Rolling...' : !diceReady ? 'Loading 3D Engine...' : 'Roll dice', " ", _jsx("span", { children: "\u2197" })] })] }), _jsxs("div", { className: "table-metrics", children: [_jsxs("div", { children: [_jsx("small", { children: "Last roll" }), _jsxs("strong", { children: [dice[0], " + ", dice[1], " = ", dice[0] + dice[1]] })] }), _jsxs("div", { children: [_jsx("small", { children: "Session" }), _jsxs("strong", { children: ["Come-out ", phase === 'comeout' ? 'active' : 'in play'] })] })] })] }), _jsxs("aside", { className: "craps-sidebar-new", children: [_jsxs("div", { className: "balance-panel", children: [_jsx("small", { children: "AVAILABLE BALANCE" }), _jsxs("strong", { children: ["$", balance.toLocaleString()] }), _jsxs("span", { className: balance >= 1000 ? 'positive' : 'negative', children: [balance >= 1000 ? '+$0.00' : `-$${(1000 - balance).toFixed(2)}`, " session P/L"] })] }), _jsx(BettingTable, { selectedBet: bet, onSelectBet: (value) => {
                                    setBet(value);
                                    play('chip');
                                }, amount: amount, onAmountChange: setAmount, disabled: rolling || phase === 'point' })] })] }), showRules && _jsx(RulesModal, { onClose: () => setShowRules(false) })] }));
}
function RulesModal({ onClose }) {
    return (_jsx("div", { className: "rules-modal-overlay", onClick: onClose, children: _jsxs("div", { className: "rules-modal-container", onClick: (e) => e.stopPropagation(), children: [_jsx("button", { className: "rules-close-button", onClick: onClose, "aria-label": "Close rules", children: "\u2715" }), _jsx("p", { className: "rules-eyebrow", children: "Craps 101" }), _jsx("h2", { className: "rules-title", children: "How to Play Craps" }), _jsx(RuleSection, { title: " The Objective", children: "Players bet on the outcome of a two-dice roll. One player (the \"shooter\") throws the dice, and the round unfolds through two distinct phases. You place your bets on the table before each roll." }), _jsxs(RuleSection, { title: " Phase 1 \u2014 The Come-Out Roll", children: ["The round begins with the come-out roll (the puck shows ", _jsx("b", { children: "OFF" }), ").", _jsxs("ul", { children: [_jsxs("li", { children: ["Roll a ", _jsx("b", { children: "7 or 11" }), " \u2192 Pass Line ", _jsx("b", { children: "wins" }), " instantly."] }), _jsxs("li", { children: ["Roll a ", _jsx("b", { children: "2, 3, or 12" }), " (Craps) \u2192 Pass Line ", _jsx("b", { children: "loses" }), "."] }), _jsxs("li", { children: ["Roll a ", _jsx("b", { children: "4, 5, 6, 8, 9, or 10" }), " \u2192 That number becomes ", _jsx("b", { children: "The Point" }), "."] })] })] }), _jsxs(RuleSection, { title: " Phase 2 \u2014 The Point Phase", children: ["Once a point is set, the shooter keeps rolling until one of two outcomes occurs:", _jsxs("ul", { children: [_jsxs("li", { children: ["The ", _jsx("b", { children: "Point" }), " is rolled again \u2192 Pass Line ", _jsx("b", { children: "wins" }), ". "] }), _jsxs("li", { children: ["A ", _jsx("b", { children: "7" }), " is rolled first (\"Seven Out\") \u2192 Pass Line ", _jsx("b", { children: "loses" }), ". "] })] })] }), _jsx("div", { className: "rules-divider" }), _jsx("h3", { className: "rules-subtitle", children: "Available Bets" }), _jsx(BetCard, { name: "Pass Line", edge: "1.41%", desc: "The classic bet. Wins on 7/11 come-out or if the point is hit again before a 7." }), _jsx(BetCard, { name: "Don't Pass", edge: "1.36%", desc: "The opposite of Pass Line. Wins on 2/3 come-out, or if a 7 is rolled before the point. A 12 is a push (tie)." }), _jsx(BetCard, { name: "Field Bet", edge: "~5.5%", desc: "One-roll bet. Wins on 2, 3, 4, 9, 10, 11, 12. Rolls of 2 or 12 pay double (2:1)." }), _jsx(BetCard, { name: "Place 6 / Place 8", edge: "1.52%", desc: "Bet that a 6 (or 8) will roll before a 7. Stays active over multiple rolls until you win or a 7 appears." }), _jsxs("div", { className: "rules-pro-tip", children: [_jsx("b", { children: " Pro Tip:" }), " Pass Line and Don't Pass have the lowest house edge in the casino. Stick with these while you learn, and avoid one-roll prop bets in the center of the table."] }), _jsx("button", { className: "rules-action-button", onClick: onClose, children: "Got it \u2014 Let's Play" })] }) }));
}
function RuleSection({ title, children }) {
    return (_jsxs("div", { className: "rules-section", children: [_jsx("h3", { className: "rules-section-title", children: title }), _jsx("div", { className: "rules-section-content", children: children })] }));
}
function BetCard({ name, edge, desc }) {
    return (_jsxs("div", { className: "bet-card", children: [_jsxs("div", { className: "bet-card-header", children: [_jsx("b", { className: "bet-card-title", children: name }), _jsxs("span", { className: "bet-card-badge", children: ["House Edge ", edge] })] }), _jsx("div", { className: "bet-card-desc", children: desc })] }));
}
export default Craps;
