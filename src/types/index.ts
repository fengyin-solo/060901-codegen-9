export type GameMode = 'normal' | 'team'

export interface Room {
  id: string
  name: string
  code: string
  createdAt: string
  expiresAt: string
  status: 'preparing' | 'playing' | 'ended'
  gameMode: GameMode
  currentTurn: number
  currentTeamIndex: number
  members: Member[]
  teams: Team[]
  topics: Topic[]
  shuffledTopics: string[]
  playerScores: Record<string, PlayerScore>
  teamScores: Record<string, number>
}

export interface Team {
  id: string
  name: string
  color: string
  emoji: string
  memberIds: string[]
}

export interface PlayerScore {
  playerId: string
  playerName: string
  score: number
  flips: number
  correctAnswers: number
}

export interface Topic {
  id: string
  roomId: string
  content: string
  type: TopicType
  author: string
  isAnonymous: boolean
  isFlipped: boolean
  createdAt: string
  color: string
}

export interface Member {
  id: string
  roomId: string
  name: string
  avatar: string
  isHost: boolean
}

export type TopicType = 'trouble' | 'music' | 'gossip' | 'recommend' | 'deep' | 'silly'

export interface TopicTemplate {
  type: TopicType
  name: string
  emoji: string
  description: string
  questions: string[]
}

export const TOPIC_COLORS: Record<TopicType, string> = {
  trouble: '#FF6B6B',
  music: '#FFD93D',
  gossip: '#FF85A2',
  recommend: '#6BCB77',
  deep: '#9D4EDD',
  silly: '#4ECDC4'
}

export const TOPIC_EMOJIS: Record<TopicType, string> = {
  trouble: '😤',
  music: '🎵',
  gossip: '☕',
  recommend: '💡',
  deep: '🤔',
  silly: '🤪'
}

export const AVATAR_EMOJIS = [
  '😀', '😎', '🥳', '🤗', '😇', '🤩', '😜', '🤭',
  '🐱', '🐶', '🐼', '🦊', '🐨', '🐯', '🦁', '🐸'
]

export const TEAM_PRESETS = [
  { name: '红队', color: '#FF6B6B', emoji: '🔴' },
  { name: '蓝队', color: '#4ECDC4', emoji: '🔵' },
  { name: '绿队', color: '#6BCB77', emoji: '🟢' },
  { name: '黄队', color: '#FFD93D', emoji: '🟡' },
  { name: '紫队', color: '#9D4EDD', emoji: '🟣' },
  { name: '橙队', color: '#FF8C42', emoji: '🟠' }
]
