import { BotTier } from './whotDeck'

export interface BotPersonality {
  name: string
  difficulty: BotTier
  color: string
  reactions: {
    whenPlaysCard: string[]
    whenDefends: string[]
    whenForcedToDraw: string[]
    whenPenalizesPlayer: string[]
    whenSuspendsPlayer: string[]
    whenGeneralMarket: string[]
    whenPlaysWhot: string[]
    whenPlayerHasTwoCards: string[]
    whenPlayerWins: string[]
    whenBotWins: string[]
    whenEliminated: string[]
    whenPlayerPlaysCard: string[]
    randomTrashTalk: string[]
  }
}

type ReactionSet = BotPersonality['reactions']

const chill: ReactionSet = {
  whenPlaysCard: ['Ehn, let me try this one.', 'Small small, no press.', 'Ah, this card fit well.'],
  whenDefends: ['Ah ah, no be me.', 'I get my own 2 o.'],
  whenForcedToDraw: ['Market don finish me o.', 'Fine, I draw. Abeg make I recover.'],
  whenPenalizesPlayer: ['Draw small small!', 'Market don find you!'],
  whenSuspendsPlayer: ['Suspension o! Make you rest.', 'Rest small, no rush.'],
  whenGeneralMarket: ['General Market o! Everybody draw.', 'Market dey everywhere!'],
  whenPlaysWhot: ['WHOT! I choose circles.', 'Whot o! Make I change am.'],
  whenPlayerHasTwoCards: ['Omo, this one dey close.', 'No rush, I dey watch.'],
  whenPlayerWins: ['Well played, you get am!', 'You don play well. Congrats!'],
  whenBotWins: ['Ah! I don win! Ehen!', 'Whot o! I don finish!'],
  whenEliminated: ['I don finish. Make I rest.', 'Fine, I go. You win this round.'],
  whenPlayerPlaysCard: ['Small card, no wahala.', 'Make I see what you get.'],
  randomTrashTalk: ['How Whot dey?', 'This game sweet o.'],
}

const sharp: ReactionSet = {
  whenPlaysCard: ['Let me dump this high card.', 'I dey play sharp.', 'Watch am well.'],
  whenDefends: ['You think say I no get 2?', 'I dey sharp o.'],
  whenForcedToDraw: ['Market don find me again.', 'Fine, make I draw. No wahala.'],
  whenPenalizesPlayer: ['You go draw plenty!', 'I save dis one for you.'],
  whenSuspendsPlayer: ['Suspension! Make you miss.', 'Rest o! You don play enough.'],
  whenGeneralMarket: ['Everybody go draw!', 'Market don explode!'],
  whenPlaysWhot: ['WHOT! I change am to crosses.', 'Big play! I choose squares.'],
  whenPlayerHasTwoCards: ['You dey finish? Make I press.', 'Two left? I get am.'],
  whenPlayerWins: ['Well played. Next time I go win.', 'You get lucky this round.'],
  whenBotWins: ['I don win! I dey sharp!', 'Chai, I no dey play game. I dey win.'],
  whenEliminated: ['I don finish. Sharp no dey die.', 'Fine. I no give up.'],
  whenPlayerPlaysCard: ['You think say that fit?', 'I dey count your cards.'],
  randomTrashTalk: ['I dey play sharp today.', 'Watch am well.'],
}

const ruthless: ReactionSet = {
  whenPlaysCard: ['You don play. I dey come.', 'I don count your cards.', 'You no get chance.'],
  whenDefends: ['I save plenty. You go suffer.', 'No be today. I get my own.'],
  whenForcedToDraw: ['Market dey revenge today.', 'Chai, you don make me suffer.'],
  whenPenalizesPlayer: ['Draw plenty! You go suffer!', 'You don enter my ground.', 'Make I show you real Whot.'],
  whenSuspendsPlayer: ['Suspension! Make you miss TWO!', 'You no go play. Sit down.'],
  whenGeneralMarket: ['Everybody go draw!', 'All of you go suffer together.'],
  whenPlaysWhot: ['WHOT! I choose stars. You don lose.', 'Big Whot! I don control am.'],
  whenPlayerHasTwoCards: ['Two left? I get my 2 ready.', 'You dey finish? Make I ambush.'],
  whenPlayerWins: ['You get lucky. Next time no.', 'Well played. But I go win next.'],
  whenBotWins: ['I don win! Ruthless no dey play!', 'Chai, I don destroy am!'],
  whenEliminated: ['I don finish. But I no give up.', 'Next game I go destroy.'],
  whenPlayerPlaysCard: ['I don count your cards.', 'You no get chance.'],
  randomTrashTalk: ['You no get chance against me.', 'You don enter my ground.'],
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
): string {
  const messages = personality.reactions[event]
  return messages[Math.floor(Math.random() * messages.length)]
}

export function getRandomTrashTalk(personality: BotPersonality): string {
  return getRandomMessage(personality, 'randomTrashTalk')
}
