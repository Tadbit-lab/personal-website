import type { Card as WhotCard, Suit, PenaltyType } from './whotDeck';

export interface BotAIContext {
  botName: string;
  botHand: WhotCard[];
  topCard: WhotCard | null;
  activeSuit: Suit | null;
  opponentHandCount: number;
  pendingPenalty?: number;
  penaltyType?: PenaltyType | 'PICK_TWO' | 'PICK_THREE';
}

function selectBestSuitForHand(hand: WhotCard[]): Suit {
  const suits: Suit[] = ['circles', 'triangles', 'crosses', 'squares', 'stars'];
  const counts: Record<Suit, number> = { circles: 0, triangles: 0, crosses: 0, squares: 0, stars: 0, whot: 0 };
  for (const c of hand) {
    if (c.suit && c.suit !== 'whot') {
      counts[c.suit] = (counts[c.suit] || 0) + 1;
    }
  }
  suits.sort((a, b) => counts[b] - counts[a]);
  return suits[0];
}

export function selectBotCard(ctx: BotAIContext): { card: WhotCard; namedSuit?: Suit } | null {
  const {
    botName,
    botHand,
    topCard,
    activeSuit,
    opponentHandCount,
    pendingPenalty = 0,
    penaltyType = null,
  } = ctx;

  if (!botHand.length || !topCard) return null;

  // Stacking & Counter Engine:
  // If there is an active penalty, ONLY a matching Pick 2 or Pick 3 card can counter and stack!
  if (pendingPenalty > 0 && penaltyType) {
    const isPickTwo = penaltyType === 'two' || penaltyType === 'PICK_TWO';
    const isPickThree = penaltyType === 'three' || penaltyType === 'PICK_THREE';
    const counterCard = botHand.find((c) =>
      (isPickTwo && c.value === 2) || (isPickThree && c.value === 5)
    );
    if (counterCard) {
      return { card: counterCard };
    }
    // Cannot counter, must take penalty from market
    return null;
  }

  // Check playability using card.value & card.suit
  const isPlayable = (card: WhotCard): boolean => {
    if (card.value === 20 || card.suit === 'whot' || card.isWild) return true;
    if (activeSuit && activeSuit !== 'whot') {
      return card.suit === activeSuit || card.value === 20 || card.isWild;
    }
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
      const namedSuit = selectBestSuitForHand(botHand);
      return { card: specialCard, namedSuit };
    }
  }

  const chosen = playable[0];
  if (chosen.value === 20 || chosen.suit === 'whot' || chosen.isWild) {
    return { card: chosen, namedSuit: selectBestSuitForHand(botHand) };
  }

  return { card: chosen };
}
