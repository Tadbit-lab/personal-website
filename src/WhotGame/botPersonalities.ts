import { BotTier, Suit, Card as WhotCard } from './whotDeck'

export interface BotReaction {
  audioFile: string
  subtitle: string
}

export interface BotPersonality {
  name: string
  difficulty: BotTier
  color: string
  reactions: {
    whenPlaysCard: BotReaction[]
    whenDefends: BotReaction[]
    whenForcedToDraw: BotReaction[]
    whenPenalizesPlayer: BotReaction[]
    whenSuspendsPlayer: BotReaction[]
    whenGeneralMarket: BotReaction[]
    whenPlaysWhot: BotReaction[]
    whenPlayerHasTwoCards: BotReaction[]
    whenPlayerWins: BotReaction[]
    whenBotWins: BotReaction[]
    whenEliminated: BotReaction[]
    whenPlayerPlaysCard: BotReaction[]
    randomTrashTalk: BotReaction[]
  }
}

type ReactionSet = BotPersonality['reactions']

const makeReaction = (audioFile: string, subtitle: string): BotReaction => ({ audioFile, subtitle })

const chill: ReactionSet = {
  whenPlaysCard: [
    makeReaction('kofi_plays_card_1', 'Ehn, make I try dis one.'),
    makeReaction('kofi_plays_card_2', 'Small small, no press.'),
  ],
  whenDefends: [
    makeReaction('kofi_defends_1', 'Ah ah, no be me.'),
    makeReaction('kofi_defends_2', 'I get my own two, no be problem.'),
  ],
  whenForcedToDraw: [
    makeReaction('kofi_forced_to_draw_1', 'Market don finish me o.'),
    makeReaction('kofi_forced_to_draw_2', 'Fine, I draw. Abeg make I recover.'),
  ],
  whenPenalizesPlayer: [
    makeReaction('kofi_penalizes_player_1', 'Draw small small!'),
    makeReaction('kofi_penalizes_player_2', 'Market don find you!'),
  ],
  whenSuspendsPlayer: [
    makeReaction('kofi_suspends_player_1', 'Suspension o! Make you rest.'),
    makeReaction('kofi_suspends_player_2', 'Rest small, no rush.'),
  ],
  whenGeneralMarket: [
    makeReaction('kofi_general_market_1', 'General Market o! Everybody draw.'),
    makeReaction('kofi_general_market_2', 'Market dey everywhere!'),
  ],
  whenPlaysWhot: [
    makeReaction('kofi_plays_whot_1', 'WHOT! I choose circles.'),
    makeReaction('kofi_plays_whot_2', 'Whot o! Make I change am.'),
  ],
  whenPlayerHasTwoCards: [
    makeReaction('kofi_player_has_two_cards_1', 'Omo, dis one dey close.'),
    makeReaction('kofi_player_has_two_cards_2', 'No rush, I dey watch.'),
  ],
  whenPlayerWins: [
    makeReaction('kofi_player_wins_1', 'Well played, you get am!'),
    makeReaction('kofi_player_wins_2', 'You don play well. Congrats!'),
  ],
  whenBotWins: [
    makeReaction('kofi_bot_wins_1', 'Ah! I don win! Ehen!'),
    makeReaction('kofi_bot_wins_2', 'Whot o! I don finish!'),
  ],
  whenEliminated: [
    makeReaction('kofi_eliminated_1', 'I don finish. Make I rest.'),
    makeReaction('kofi_eliminated_2', 'Fine, I go. You win this round.'),
  ],
  whenPlayerPlaysCard: [
    makeReaction('kofi_player_plays_card_1', 'Small card, no wahala.'),
    makeReaction('kofi_player_plays_card_2', 'Make I see wetin you get.'),
  ],
  randomTrashTalk: [
    makeReaction('kofi_random_trash_talk_1', 'How Whot dey?'),
    makeReaction('kofi_random_trash_talk_2', 'Dis game sweet o.'),
  ],
}

const sharp: ReactionSet = {
  whenPlaysCard: [
    makeReaction('amaka_plays_card_1', 'Make I dump dis high card.'),
    makeReaction('amaka_plays_card_2', 'I dey play sharp.'),
  ],
  whenDefends: [
    makeReaction('amaka_defends_1', 'You think say I no get two?'),
    makeReaction('amaka_defends_2', 'I dey sharp o.'),
  ],
  whenForcedToDraw: [
    makeReaction('amaka_forced_to_draw_1', 'Market don find me again.'),
    makeReaction('amaka_forced_to_draw_2', 'Fine, make I draw. No wahala.'),
  ],
  whenPenalizesPlayer: [
    makeReaction('amaka_penalizes_player_1', 'You go draw plenty!'),
    makeReaction('amaka_penalizes_player_2', 'I save dis one for you.'),
  ],
  whenSuspendsPlayer: [
    makeReaction('amaka_suspends_player_1', 'Suspension! Make you miss.'),
    makeReaction('amaka_suspends_player_2', 'Rest o! You don play enough.'),
  ],
  whenGeneralMarket: [
    makeReaction('amaka_general_market_1', 'Everybody go draw!'),
    makeReaction('amaka_general_market_2', 'Market don explode!'),
  ],
  whenPlaysWhot: [
    makeReaction('amaka_plays_whot_1', 'WHOT! I change am to crosses.'),
    makeReaction('amaka_plays_whot_2', 'Big play! I choose squares.'),
  ],
  whenPlayerHasTwoCards: [
    makeReaction('amaka_player_has_two_cards_1', 'You dey finish? Make I press.'),
    makeReaction('amaka_player_has_two_cards_2', 'Two left? I get am.'),
  ],
  whenPlayerWins: [
    makeReaction('amaka_player_wins_1', 'Well played. Next time I go win.'),
    makeReaction('amaka_player_wins_2', 'You get lucky this round.'),
  ],
  whenBotWins: [
    makeReaction('amaka_bot_wins_1', 'I don win! I dey sharp!'),
    makeReaction('amaka_bot_wins_2', 'Chai, I no dey play game. I dey win.'),
  ],
  whenEliminated: [
    makeReaction('amaka_eliminated_1', 'I don finish. Sharp no dey die.'),
    makeReaction('amaka_eliminated_2', 'Fine. I no give up.'),
  ],
  whenPlayerPlaysCard: [
    makeReaction('amaka_player_plays_card_1', 'You think say dat fit?'),
    makeReaction('amaka_player_plays_card_2', 'I dey count your cards.'),
  ],
  randomTrashTalk: [
    makeReaction('amaka_random_trash_talk_1', 'I dey play sharp today.'),
    makeReaction('amaka_random_trash_talk_2', 'Watch am well.'),
  ],
}

const ruthless: ReactionSet = {
  whenPlaysCard: [
    makeReaction('tunde_plays_card_1', 'You don play. I dey come.'),
    makeReaction('tunde_plays_card_2', 'I don count your cards.'),
  ],
  whenDefends: [
    makeReaction('tunde_defends_1', 'I save plenty. You go suffer.'),
    makeReaction('tunde_defends_2', 'No be today. I get my own.'),
  ],
  whenForcedToDraw: [
    makeReaction('tunde_forced_to_draw_1', 'Market dey revenge today.'),
    makeReaction('tunde_forced_to_draw_2', 'Chai, you don make me suffer.'),
  ],
  whenPenalizesPlayer: [
    makeReaction('tunde_penalizes_player_1', 'Draw plenty! You go suffer!'),
    makeReaction('tunde_penalizes_player_2', 'You don enter my ground.'),
  ],
  whenSuspendsPlayer: [
    makeReaction('tunde_suspends_player_1', 'Suspension! Make you miss two!'),
    makeReaction('tunde_suspends_player_2', 'You no go play. Sit down.'),
  ],
  whenGeneralMarket: [
    makeReaction('tunde_general_market_1', 'Everybody go draw!'),
    makeReaction('tunde_general_market_2', 'All of you go suffer together.'),
  ],
  whenPlaysWhot: [
    makeReaction('tunde_plays_whot_1', 'WHOT! I choose stars. You don lose.'),
    makeReaction('tunde_plays_whot_2', 'Big Whot! I don control am.'),
  ],
  whenPlayerHasTwoCards: [
    makeReaction('tunde_player_has_two_cards_1', 'Two left? I get my two ready.'),
    makeReaction('tunde_player_has_two_cards_2', 'You dey finish? Make I ambush.'),
  ],
  whenPlayerWins: [
    makeReaction('tunde_player_wins_1', 'You get lucky. Next time no.'),
    makeReaction('tunde_player_wins_2', 'Well played. But I go win next.'),
  ],
  whenBotWins: [
    makeReaction('tunde_bot_wins_1', 'I don win! Ruthless no dey play!'),
    makeReaction('tunde_bot_wins_2', 'Chai, I don destroy am!'),
  ],
  whenEliminated: [
    makeReaction('tunde_eliminated_1', 'I don finish. But I no give up.'),
    makeReaction('tunde_eliminated_2', 'Next game I go destroy.'),
  ],
  whenPlayerPlaysCard: [
    makeReaction('tunde_player_plays_card_1', 'I don count your cards.'),
    makeReaction('tunde_player_plays_card_2', 'You no get chance.'),
  ],
  randomTrashTalk: [
    makeReaction('tunde_random_trash_talk_1', 'You no get chance against me.'),
    makeReaction('tunde_random_trash_talk_2', 'You don enter my ground.'),
  ],
}

export const BOTS: BotPersonality[] = [
  { name: 'Kofi', difficulty: 'chill', color: 'var(--teal)', reactions: chill },
  { name: 'Amaka', difficulty: 'sharp', color: 'var(--yellow, #d4a843)', reactions: sharp },
  { name: 'Tunde', difficulty: 'ruthless', color: 'var(--red)', reactions: ruthless },
]

export function getBot(personalityKey: BotTier): BotPersonality {
  return BOTS.find((bot) => bot.difficulty === personalityKey) || BOTS[0]
}

export function getRandomMessage(
  personality: BotPersonality,
  event: keyof BotPersonality['reactions']
): BotReaction & string {
  const messages = personality.reactions[event]
  const choice = messages[Math.floor(Math.random() * messages.length)]
  return Object.assign(new String(choice.subtitle), { ...choice }) as BotReaction & string
}

export function getRandomTrashTalk(personality: BotPersonality): BotReaction & string {
  return getRandomMessage(personality, 'randomTrashTalk')
}

export type ReactionEvent = keyof BotPersonality['reactions']

export function getRandomReaction(
  botName: string,
  event: ReactionEvent,
  namedSuit?: Suit | null
): BotReaction | null {
  const bot = BOTS.find((candidate) => candidate.name.toLowerCase() === botName.toLowerCase())
  if (!bot) return null

  // Special Suit-Accurate Dispatch for Whot (20) plays
  if (event === 'whenPlaysWhot' && namedSuit) {
    const suitName = namedSuit.toLowerCase() as Suit
    if (bot.name.toLowerCase() === 'kofi') {
      if (suitName === 'circles') return bot.reactions.whenPlaysWhot[0]
      return bot.reactions.whenPlaysWhot[1] // Suit-neutral line ("Whot o! Make I change am.")
    }
    if (bot.name.toLowerCase() === 'amaka') {
      if (suitName === 'crosses') return bot.reactions.whenPlaysWhot[0]
      if (suitName === 'squares') return bot.reactions.whenPlaysWhot[1]
      // Dynamic subtitle fix for other suits to match actual called suit
      return makeReaction('amaka_plays_whot_2', `WHOT! I choose ${suitName}.`)
    }
    if (bot.name.toLowerCase() === 'tunde') {
      if (suitName === 'stars') return bot.reactions.whenPlaysWhot[0]
      return bot.reactions.whenPlaysWhot[1] // Suit-neutral line ("Big Whot! I don control am.")
    }
  }

  const reactions = bot.reactions[event]
  return reactions[Math.floor(Math.random() * reactions.length)] ?? null
}

/**
 * Context-aware helper to get the exact matching bot reaction based on card played
 */
export function getCardActionReaction(
  botName: string,
  card: WhotCard,
  isDefending = false,
  namedSuit?: Suit
): BotReaction | null {
  const val = Number(card.value)

  if (val === 20 || card.suit === 'whot' || card.isWild) {
    return getRandomReaction(botName, 'whenPlaysWhot', namedSuit)
  }
  if (val === 2 || val === 5) {
    return getRandomReaction(botName, isDefending ? 'whenDefends' : 'whenPenalizesPlayer')
  }
  if (val === 8) {
    return getRandomReaction(botName, 'whenSuspendsPlayer')
  }
  if (val === 14) {
    return getRandomReaction(botName, 'whenGeneralMarket')
  }

  return getRandomReaction(botName, 'whenPlaysCard')
}