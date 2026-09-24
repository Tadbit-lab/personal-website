import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import Dice from './Dice';
import StatsTable from './StatsTable';
import RollButton from './RollButton';
import { init as initDiceRoller, rollTwo } from '../dice/DiceRoller';
import './CrapsGame.css';
function CrapsGame() {
    const [die1, setDie1] = useState(1);
    const [die2, setDie2] = useState(1);
    const [rolling, setRolling] = useState(false);
    const [is3DReady, setIs3DReady] = useState(false);
    const [phase, setPhase] = useState('comeout');
    const [pointNumber, setPointNumber] = useState(null);
    const [betType, setBetType] = useState('pass');
    const [betAmount, setBetAmount] = useState(10);
    const [balance, setBalance] = useState(1000);
    const [totalRolls, setTotalRolls] = useState(0);
    const [wins, setWins] = useState(0);
    const [losses, setLosses] = useState(0);
    const [currentStreak, setCurrentStreak] = useState(0);
    const [streakType, setStreakType] = useState('none');
    const [message, setMessage] = useState('Place your bet and roll the dice.');
    const [messageType, setMessageType] = useState('neutral');
    const [history, setHistory] = useState([]);
    const diceSound = useRef(null);
    const winSound = useRef(null);
    const loseSound = useRef(null);
    const welcomeSound = useRef(null);
    // Synchronous locks to prevent sound double firing
    const isRollingActive = useRef(false);
    const welcomePlayed = useRef(false);
    useEffect(() => {
        diceSound.current = new Audio('/crapsgame/sounds/dice-roll.mp3');
        winSound.current = new Audio('/crapsgame/sounds/win.mp3');
        loseSound.current = new Audio('/crapsgame/sounds/lose.mp3');
        welcomeSound.current = new Audio('/crapsgame/sounds/welcome.mp3');
        if (!welcomePlayed.current) {
            welcomeSound.current.play().catch(() => undefined);
            welcomePlayed.current = true;
        }
        let cancelled = false;
        const timer = window.setTimeout(() => {
            initDiceRoller('#dice-container-crapsgame')
                .then((box) => {
                if (!cancelled && box && box.renderer) {
                    setIs3DReady(true);
                }
                else if (!cancelled) {
                    setIs3DReady(false);
                }
            })
                .catch((err) => {
                console.error('[CrapsGame] 3D init failed:', err);
                if (!cancelled)
                    setIs3DReady(false);
            });
        }, 50);
        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, []);
    const stopAllSounds = useCallback(() => {
        ;
        [diceSound, winSound, loseSound, welcomeSound].forEach((ref) => {
            if (ref.current) {
                ref.current.pause();
                ref.current.currentTime = 0;
            }
        });
    }, []);
    const handleWin = useCallback((amount, msg) => {
        setBalance((prev) => prev + amount);
        setWins((prev) => prev + 1);
        setMessage(msg);
        setMessageType('win');
        setCurrentStreak((prev) => (streakType === 'win' ? prev + 1 : 1));
        setStreakType('win');
        stopAllSounds();
        if (winSound.current)
            winSound.current.play().catch(() => undefined);
    }, [streakType, stopAllSounds]);
    const handleLoss = useCallback((amount, msg) => {
        setBalance((prev) => prev - amount);
        setLosses((prev) => prev + 1);
        setMessage(msg);
        setMessageType('lose');
        setCurrentStreak((prev) => (streakType === 'loss' ? prev + 1 : 1));
        setStreakType('loss');
        stopAllSounds();
        if (loseSound.current)
            loseSound.current.play().catch(() => undefined);
    }, [streakType, stopAllSounds]);
    const rollDice = useCallback(async () => {
        if (isRollingActive.current || rolling)
            return;
        const clampedBet = Math.max(1, Math.min(betAmount, balance));
        if (clampedBet > balance || balance <= 0) {
            setMessage('Insufficient balance.');
            setMessageType('lose');
            return;
        }
        isRollingActive.current = true;
        setRolling(true);
        stopAllSounds();
        if (diceSound.current) {
            diceSound.current.play().catch(() => undefined);
        }
        const d1 = Math.floor(Math.random() * 6) + 1;
        const d2 = Math.floor(Math.random() * 6) + 1;
        try {
            await rollTwo(d1, d2, '#dice-container-crapsgame');
            setIs3DReady(true);
        }
        catch (err) {
            console.warn('[CrapsGame] 3D roll failed, using 2D fallback');
            await new Promise((resolve) => setTimeout(resolve, 800));
        }
        const total = d1 + d2;
        setDie1(d1);
        setDie2(d2);
        setTotalRolls((prev) => prev + 1);
        let rollResult = 'point';
        if (phase === 'comeout') {
            if (total === 7 || total === 11) {
                if (betType === 'pass') {
                    rollResult = 'win';
                    handleWin(clampedBet, `Natural ${total}! Pass Line wins.`);
                }
                else {
                    rollResult = 'loss';
                    handleLoss(clampedBet, `Natural ${total}. Don't Pass loses.`);
                }
            }
            else if (total === 2 || total === 3) {
                if (betType === 'pass') {
                    rollResult = 'loss';
                    handleLoss(clampedBet, `Craps ${total}. Pass Line loses.`);
                }
                else {
                    rollResult = 'win';
                    handleWin(clampedBet, `Craps ${total}! Don't Pass wins.`);
                }
            }
            else if (total === 12) {
                if (betType === 'pass') {
                    rollResult = 'loss';
                    handleLoss(clampedBet, `Craps 12. Pass Line loses.`);
                }
                else {
                    rollResult = 'push';
                    setMessage(`Rolled 12. Don't Pass pushes (tie). Bet returned.`);
                    setMessageType('neutral');
                }
            }
            else {
                rollResult = 'point';
                setPointNumber(total);
                setPhase('point');
                setMessage(`Point set to ${total}. Roll it again before rolling a 7.`);
                setMessageType('point');
            }
        }
        else {
            if (total === pointNumber) {
                if (betType === 'pass') {
                    rollResult = 'win';
                    handleWin(clampedBet, `Hit point ${total}! Pass Line wins.`);
                }
                else {
                    rollResult = 'loss';
                    handleLoss(clampedBet, `Point ${total} hit. Don't Pass loses.`);
                }
                setPhase('comeout');
                setPointNumber(null);
            }
            else if (total === 7) {
                if (betType === 'pass') {
                    rollResult = 'loss';
                    handleLoss(clampedBet, `Seven Out! Pass Line loses.`);
                }
                else {
                    rollResult = 'win';
                    handleWin(clampedBet, `Seven Out! Don't Pass wins.`);
                }
                setPhase('comeout');
                setPointNumber(null);
            }
            else {
                rollResult = 'point';
                setMessage(`Rolled ${total}. Point remains ${pointNumber}.`);
                setMessageType('neutral');
            }
        }
        setHistory((prev) => [
            {
                roll: total,
                die1: d1,
                die2: d2,
                result: rollResult,
                betType,
            },
            ...prev,
        ].slice(0, 50));
        setRolling(false);
        isRollingActive.current = false;
    }, [
        rolling,
        betAmount,
        balance,
        phase,
        betType,
        pointNumber,
        stopAllSounds,
        handleWin,
        handleLoss,
    ]);
    const resetGame = useCallback(() => {
        setDie1(1);
        setDie2(1);
        setPhase('comeout');
        setPointNumber(null);
        setBalance(1000);
        setTotalRolls(0);
        setWins(0);
        setLosses(0);
        setCurrentStreak(0);
        setStreakType('none');
        setMessage('Place your bet and roll the dice.');
        setMessageType('neutral');
        setHistory([]);
        isRollingActive.current = false;
    }, []);
    const recentHistory = useMemo(() => history.slice(0, 20), [history]);
    return (_jsxs("div", { className: "craps-game-wrapper", style: {
            backgroundImage: "url('/crapsgame/images/dice-on-craps-table-2260559.jpg')",
        }, children: [_jsx("div", { className: "craps-overlay" }), _jsxs("div", { className: "craps-game", children: [_jsxs("div", { className: "craps-header", children: [_jsx("h1", { children: "Craps Simulator" }), _jsx("p", { children: "Accurate Pass Line and Don't Pass rules" })] }), _jsxs("div", { className: "craps-layout", children: [_jsxs("div", { className: "craps-main", children: [_jsxs("div", { className: "phase-indicator", children: ["Phase:", ' ', _jsx("span", { className: "phase-value", children: phase === 'comeout' ? 'COME OUT' : `POINT — ${pointNumber}` })] }), _jsx("div", { id: "dice-container-crapsgame", className: "dice-container-crapsgame", children: !is3DReady && (_jsxs(_Fragment, { children: [_jsx(Dice, { value: die1, rolling: rolling }), _jsx(Dice, { value: die2, rolling: rolling })] })) }), _jsx("div", { className: `craps-message ${messageType}`, children: message }), _jsxs("div", { className: "craps-controls", children: [_jsxs("div", { className: "craps-bet-row", children: [_jsxs("div", { children: [_jsx("label", { htmlFor: "craps-bet-type", children: "Bet Type" }), _jsxs("select", { id: "craps-bet-type", value: betType, onChange: (e) => setBetType(e.target.value), disabled: phase === 'point' || rolling, children: [_jsx("option", { value: "pass", children: "Pass Line" }), _jsx("option", { value: "dontpass", children: "Don't Pass" })] })] }), _jsxs("div", { children: [_jsx("label", { htmlFor: "craps-bet-amount", children: "Bet Amount ($)" }), _jsx("input", { type: "number", id: "craps-bet-amount", min: 1, max: balance, value: betAmount, onChange: (e) => setBetAmount(Math.max(1, parseInt(e.target.value) || 1)), disabled: rolling })] })] }), _jsx(RollButton, { onRoll: rollDice, onReset: resetGame, disabled: balance <= 0 || rolling, rolling: rolling })] }), recentHistory.length > 0 && (_jsxs("div", { className: "history-card", children: [_jsx("h3", { children: "Roll History" }), recentHistory.map((entry, i) => (_jsxs("div", { className: "history-item", children: [_jsxs("span", { children: ["[", entry.die1, "+", entry.die2, "] = ", entry.roll, " (", entry.betType === 'pass' ? 'Pass' : "Don't Pass", ")"] }), _jsx("span", { className: `history-status-${entry.result}`, style: {
                                                            color: entry.result === 'win'
                                                                ? 'var(--color-green)'
                                                                : entry.result === 'loss'
                                                                    ? 'var(--color-red)'
                                                                    : 'var(--text-muted)',
                                                        }, children: entry.result === 'win'
                                                            ? 'WIN'
                                                            : entry.result === 'loss'
                                                                ? 'LOSS'
                                                                : entry.result === 'push'
                                                                    ? 'PUSH'
                                                                    : '—' })] }, i)))] }))] }), _jsxs("div", { className: "craps-sidebar", children: [_jsxs("div", { className: "balance-display", children: [_jsx("div", { className: "balance-label", children: "Balance" }), _jsxs("div", { className: "balance-value", style: {
                                                    color: balance > 1000
                                                        ? 'var(--color-green)'
                                                        : balance < 1000
                                                            ? 'var(--color-red)'
                                                            : 'var(--text-primary)',
                                                }, children: ["$", balance.toLocaleString()] })] }), _jsx(StatsTable, { totalRolls: totalRolls, wins: wins, losses: losses, currentStreak: currentStreak, streakType: streakType })] })] })] })] }));
}
export default CrapsGame;
