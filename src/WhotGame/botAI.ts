import type { Card as WhotCard, Suit } from './whotDeck';

export interface BotAIContext {
  botName: string;
  botHand: WhotCard[];
  topCard: WhotCard | null;
  activeSuit: Suit | null;
  opponentHandCount: number;
}

export function selectBotCard(ctx: BotAIContext): { card: WhotCard; namedSuit?: Suit } | null {
  const { botName, botHand, topCard, activeSuit, opponentHandCount } = ctx;
  if (!botHand.length || !topCard) return null;

  // Check playability using card.value & card.suit
  const isPlayable = (card: WhotCard): boolean => {
    if (card.value === 20 || card.suit === 'whot') return true;
    if (activeSuit) return card.suit === activeSuit;
    return card.suit === topCard.suit || card.value === topCard.value;
  };

  const playable = botHand.filter(isPlayable);
  if (!playable.length) return null;

  const normalizedBot = (botName || '').toLowerCase();

  // AMAKA (Ruthless): Penalty hoarding (value 2 or 5)
  if (normalizedBot.includes('amaka')) {
    if (opponentHandCount <= 2) {
      const penaltyCard = playable.find(c => c.value === 2 || c.value === 5);
      if (penaltyCard) return { card: penaltyCard };
    }
    const nonPenalty = playable.find(c => c.value !== 2 && c.value !== 5 && c.value !== 20);
    if (nonPenalty) return { card: nonPenalty };
  }

  // KOFI (Chill): High card dumping
  if (normalizedBot.includes('kofi')) {
    if (botHand.length > 3) {
      const nonWhotPlayable = playable.filter(c => c.value !== 20);
      if (nonWhotPlayable.length) {
        nonWhotPlayable.sort((a, b) => Number(b.value) - Number(a.value));
        return { card: nonWhotPlayable[0] };
      }
    }
  }

  // TUNDE (Chaotic): Early Whot 20 & special cards
  if (normalizedBot.includes('tunde')) {
    const specialCard = playable.find(c => c.value === 1 || c.value === 8 || c.value === 20);
    if (specialCard) {
      const suits: Suit[] = ['circles', 'triangles', 'crosses', 'squares', 'stars'];
      const namedSuit = suits[Math.floor(Math.random() * suits.length)];
      return { card: specialCard, namedSuit };
    }
  }

  return { card: playable[0] };
}
