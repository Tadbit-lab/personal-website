export const CARD_BACKS = [
  { id: 'classic', label: 'Classic', description: 'Deep navy with a quiet geometric pattern.' },
  { id: 'ankara', label: 'Ankara', description: 'A bold West African-inspired woven pattern.' },
  { id: 'gold_foil', label: 'Gold Foil', description: 'Warm metallic detailing on midnight.' },
  { id: 'midnight_neon', label: 'Midnight Neon', description: 'Electric teal lines across a dark base.' },
  { id: 'naija_stripe', label: 'Naija Stripe', description: 'Green and white vertical stripes.' },
  { id: 'obsidian', label: 'Obsidian', description: 'A minimal polished black finish.' },
] as const

export const TABLE_THEMES = [
  { id: 'lagos_green', label: 'Lagos Green', description: 'Classic green felt with a soft glow.' },
  { id: 'warri_emerald', label: 'Warri Emerald', description: 'Deep emerald with a cool edge.' },
  { id: 'royal_gold', label: 'Royal Gold', description: 'Dark felt with restrained gold accents.' },
  { id: 'night_black', label: 'Night Black', description: 'A clean charcoal table under low light.' },
  { id: 'felt_glass', label: 'Felt Glass', description: 'Translucent obsidian glass over deep Lagos felt.' },
  { id: 'midnight_ink', label: 'Midnight Ink', description: 'Ultra-dark ink canvas with crisp mint rail.' },
  { id: 'lagos_night', label: 'Lagos Night', description: 'Late-night Third Mainland emerald and amber.' },
  { id: 'adire', label: 'Adire', description: 'Indigo resist-dyed cloth weave with silver trim.' },
] as const

export const AVATAR_FRAMES = [
  { id: 'none', label: 'None', description: 'No frame.' },
  { id: 'thin_steel', label: 'Thin Steel', description: 'A slim brushed-steel ring.' },
  { id: 'gold_ring', label: 'Gold Ring', description: 'A fine gold avatar ring.' },
  { id: 'streak_ring', label: 'Streak Ring', description: 'A teal ring for a current win streak.' },
  { id: 'champion_laurel', label: 'Champion Laurel', description: 'A gold-laurel frame for leaderboard rank one.' },
  { id: 'glass_ring', label: 'Glass Ring', description: 'Iridescent chrome glass ring.' },
  { id: 'call_ring', label: 'Call Ring', description: 'Volt mint ring pulsing for Whot callers.' },
] as const

export const TITLES = [
  { id: 'the_seer', label: 'The Seer', unlock: 'Reach a 3-win streak.' },
  { id: 'market_boss', label: 'Market Boss', unlock: 'Play 10 matches.' },
  { id: 'last_card', label: 'Last Card', unlock: 'Win your first match.' },
  { id: 'sharp_player', label: 'Sharp Player', unlock: 'Win 10 matches.' },
  { id: 'senior_man', label: 'Senior Man', unlock: 'Win 25 matches.' },
  { id: 'table_kingpin', label: 'Table Kingpin', unlock: 'Finish in the top three.' },
] as const

export const PERSONALITY_BADGES = [
  { id: 'sharp', label: 'Sharp', description: 'Reads the table with precision.' },
  { id: 'clutch', label: 'Clutch', description: 'Keeps composure when the stakes rise.' },
  { id: 'seer', label: 'Seer', description: 'Sees the next move before it lands.' },
  { id: 'market', label: 'Market', description: 'Always watching the draw pile.' },
  { id: 'chaos', label: 'Chaos', description: 'Never plays the expected move.' },
  { id: 'patient', label: 'Patient', description: 'Waits for the right opening.' },
  { id: 'bully', label: 'Bully', description: 'Keeps pressure on every turn.' },
  { id: 'diplomat', label: 'Diplomat', description: 'Knows when to keep the table calm.' },
] as const

export const ACHIEVEMENTS = [
  { id: 'first_win', label: 'First Win', description: 'Win your first ranked match.' },
  { id: 'wins_10', label: 'Ten Wins', description: 'Win 10 ranked matches.' },
  { id: 'wins_25', label: 'Quarter Century', description: 'Win 25 ranked matches.' },
  { id: 'comeback_king', label: 'Comeback King', description: 'Win after drawing at least 5 cards.' },
  { id: 'pick2_sniper', label: 'Pick 2 Sniper', description: 'Win a match after playing a Pick 2.' },
  { id: 'pick5_punisher', label: 'Pick 5 Punisher', description: 'Win a match after playing a Pick 5.' },
  { id: 'whot_caller', label: 'Whot Caller', description: 'Call Whot in a ranked match.' },
  { id: 'general_market_survivor', label: 'Market Survivor', description: 'Win after a General Market.' },
  { id: 'undefeated_3', label: 'Three in a Row', description: 'Reach a 3-match winning streak.' },
  { id: 'host_veteran', label: 'Host Veteran', description: 'Win a match as room host.' },
  { id: 'card_counter', label: 'Card Counter', description: 'Play 100 ranked cards.' },
  { id: 'table_regular', label: 'Table Regular', description: 'Complete 10 ranked matches.' },
] as const

export type CardBackId = typeof CARD_BACKS[number]['id']
export type TableThemeId = typeof TABLE_THEMES[number]['id']
export type AvatarFrameId = typeof AVATAR_FRAMES[number]['id']
export type TitleId = typeof TITLES[number]['id']
export type PersonalityBadgeId = typeof PERSONALITY_BADGES[number]['id']
export type AchievementId = typeof ACHIEVEMENTS[number]['id']

export function dicebearAvatarUrl(displayName: string, generator: 'bottts' | 'identicon' = 'bottts'): string {
  return `https://api.dicebear.com/7.x/${generator}/svg?seed=${encodeURIComponent(displayName.trim() || 'Player')}`
}

export function presetAvatarUrl(avatarId: string): string {
  const number = Number(avatarId.match(/\d+$/)?.[0] ?? 1)
  const palettes = [
    ['#56c6a4', '#153c3a'], ['#e7a35d', '#542d47'], ['#79a7ee', '#203254'],
    ['#e27e83', '#482638'], ['#b78ce5', '#352856'], ['#d9c368', '#4e4220'],
    ['#5cb5c2', '#183e52'], ['#ed9568', '#4d3029'], ['#8ebf71', '#294329'],
    ['#d17cbb', '#492b4a'], ['#9ca9bd', '#303a4d'], ['#d6a14a', '#50351d'],
  ]
  const [accent, base] = palettes[(number - 1 + palettes.length) % palettes.length]
  const shape = number % 3
  const art = shape === 0
    ? `<path d="M13 30c0-9 6-15 15-15s15 6 15 15v11H13z" fill="${accent}"/><circle cx="28" cy="18" r="9" fill="${accent}"/>`
    : shape === 1
      ? `<circle cx="28" cy="26" r="17" fill="${accent}"/><path d="M14 42 19 31h18l5 11" fill="${base}"/>`
      : `<path d="M11 42V29c0-11 7-18 17-18s17 7 17 18v13z" fill="${accent}"/><circle cx="28" cy="25" r="7" fill="${base}"/>`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56"><rect width="56" height="56" rx="28" fill="${base}"/><path d="M7 12h3M45 44h4M45 12h3M8 44h3" stroke="${accent}" stroke-width="2" stroke-linecap="round"/>${art}<circle cx="22" cy="27" r="1.2" fill="${base}"/><circle cx="34" cy="27" r="1.2" fill="${base}"/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}
