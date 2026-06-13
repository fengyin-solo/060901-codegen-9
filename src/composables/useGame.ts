import { ref, computed } from 'vue'
import type { Room, Topic, Team } from '@/types'
import { getRoomById, saveRoom } from '@/utils/storage'
import { getRandomBackupQuestion } from '@/topics'
import { getRandomItem } from '@/utils/helpers'

export function useGame() {
  const currentTopic = ref<Topic | null>(null)
  const isFlipping = ref(false)
  const isShuffling = ref(false)
  const showTruthOrDare = ref(false)
  const currentPlayer = ref<string>('')
  const lastFlippingMemberId = ref<string>('')
  const activeRoomId = ref<string>('')

  const getNextUnflippedTopic = (room: Room): Topic | undefined => {
    if (room.shuffledTopics.length === 0) return undefined
    const startIndex = room.currentTurn % room.shuffledTopics.length
    for (let i = 0; i < room.shuffledTopics.length; i++) {
      const idx = (startIndex + i) % room.shuffledTopics.length
      const topicId = room.shuffledTopics[idx]
      const topic = room.topics.find(t => t.id === topicId)
      if (topic && !topic.isFlipped) {
        return topic
      }
    }
    return undefined
  }

  const getCurrentPlayer = (room: Room): string => {
    if (room.members.length === 0) return ''
    const memberIndex = room.currentTurn % room.members.length
    return room.members[memberIndex].name
  }

  const getCurrentTeam = (room: Room): Team | undefined => {
    if (room.gameMode !== 'team' || room.teams.length === 0) return undefined
    return room.teams[room.currentTeamIndex % room.teams.length]
  }

  const getCurrentTeamPlayer = (room: Room): string => {
    const team = getCurrentTeam(room)
    if (!team || team.memberIds.length === 0) return ''
    
    const teamTurnCount = Math.floor(room.currentTurn / room.teams.length)
    const memberIndex = teamTurnCount % team.memberIds.length
    const memberId = team.memberIds[memberIndex]
    const member = room.members.find(m => m.id === memberId)
    return member?.name || ''
  }

  const getCurrentTeamPlayerId = (room: Room): string => {
    const team = getCurrentTeam(room)
    if (!team || team.memberIds.length === 0) return ''
    
    const teamTurnCount = Math.floor(room.currentTurn / room.teams.length)
    const memberIndex = teamTurnCount % team.memberIds.length
    return team.memberIds[memberIndex]
  }

  const getCurrentPlayerId = (room: Room): string => {
    if (room.gameMode === 'team') {
      return getCurrentTeamPlayerId(room)
    }
    if (room.members.length === 0) return ''
    const memberIndex = room.currentTurn % room.members.length
    return room.members[memberIndex].id
  }

  const getCurrentPlayerName = (room: Room): string => {
    if (room.gameMode === 'team') {
      return getCurrentTeamPlayer(room)
    }
    return getCurrentPlayer(room)
  }

  const advanceTurn = (room: Room) => {
    room.currentTurn++
    if (room.gameMode === 'team') {
      room.currentTeamIndex = (room.currentTeamIndex + 1) % room.teams.length
    }
  }

  const flipNextCard = (roomId: string): Topic | null => {
    const room = getRoomById(roomId)
    if (!room || room.status !== 'playing') return null

    const topic = getNextUnflippedTopic(room)
    if (!topic) {
      return null
    }

    isFlipping.value = true

    topic.isFlipped = true
    currentTopic.value = topic
    activeRoomId.value = roomId

    const playerId = getCurrentPlayerId(room)
    lastFlippingMemberId.value = playerId
    
    if (playerId && room.playerScores[playerId]) {
      room.playerScores[playerId].flips++
    }

    advanceTurn(room)
    saveRoom(room)
    
    currentPlayer.value = getCurrentPlayerName(room)
    showTruthOrDare.value = true

    setTimeout(() => {
      isFlipping.value = false
    }, 600)

    return topic
  }

  const addScore = (roomId: string, points: number, playerId?: string): boolean => {
    const room = getRoomById(roomId)
    if (!room || room.status !== 'playing') return false

    const targetPlayerId = playerId || lastFlippingMemberId.value
    if (!targetPlayerId) return false

    if (room.playerScores[targetPlayerId]) {
      room.playerScores[targetPlayerId].score += points
      if (points > 0) {
        room.playerScores[targetPlayerId].correctAnswers++
      }
    }

    if (room.gameMode === 'team') {
      const team = room.teams.find(t => t.memberIds.includes(targetPlayerId))
      if (team && room.teamScores[team.id] !== undefined) {
        room.teamScores[team.id] += points
      }
    }

    saveRoom(room)
    return true
  }

  const emergencyPick = (roomId: string): Topic | null => {
    const room = getRoomById(roomId)
    if (!room) return null

    const unflippedTopics = room.topics.filter(t => !t.isFlipped)
    
    if (unflippedTopics.length > 0) {
      const randomTopic = getRandomItem(unflippedTopics)
      randomTopic.isFlipped = true
      currentTopic.value = randomTopic
      activeRoomId.value = roomId
      
      const playerId = getCurrentPlayerId(room)
      lastFlippingMemberId.value = playerId
      if (playerId && room.playerScores[playerId]) {
        room.playerScores[playerId].flips++
      }
      
      advanceTurn(room)
      saveRoom(room)
      return randomTopic
    } else {
      const backupQuestion = getRandomBackupQuestion()
      const emergencyTopic: Topic = {
        id: 'emergency-' + Date.now(),
        roomId,
        content: backupQuestion,
        type: 'silly',
        author: '急救箱',
        isAnonymous: true,
        isFlipped: true,
        createdAt: new Date().toISOString(),
        color: '#FFD93D'
      }
      currentTopic.value = emergencyTopic
      activeRoomId.value = roomId
      return emergencyTopic
    }
  }

  const shuffleCards = (roomId: string): boolean => {
    const room = getRoomById(roomId)
    if (!room || room.status !== 'playing') return false

    isShuffling.value = true
    
    room.topics.forEach(t => t.isFlipped = false)
    const shuffledIds = [...room.topics].sort(() => Math.random() - 0.5).map(t => t.id)
    room.shuffledTopics = shuffledIds
    room.currentTurn = 0
    room.currentTeamIndex = 0
    currentTopic.value = null
    activeRoomId.value = roomId
    
    saveRoom(room)

    setTimeout(() => {
      isShuffling.value = false
    }, 1000)

    return true
  }

  const progress = computed(() => {
    const roomId = activeRoomId.value
    if (!roomId) return { flipped: 0, total: 0, percentage: 0 }
    const room = getRoomById(roomId)
    if (!room) return { flipped: 0, total: 0, percentage: 0 }
    const flipped = room.topics.filter(t => t.isFlipped).length
    const total = room.topics.length
    return {
      flipped,
      total,
      percentage: total > 0 ? Math.round((flipped / total) * 100) : 0
    }
  })

  const getUnflippedCount = (roomId: string): number => {
    const room = getRoomById(roomId)
    if (!room) return 0
    return room.topics.filter(t => !t.isFlipped).length
  }

  const getSortedPlayerScores = (room: Room) => {
    return Object.values(room.playerScores)
      .sort((a, b) => b.score - a.score)
  }

  const getSortedTeamScores = (room: Room) => {
    return room.teams
      .map(team => ({
        ...team,
        score: room.teamScores[team.id] || 0
      }))
      .sort((a, b) => b.score - a.score)
  }

  const closeTruthOrDare = () => {
    showTruthOrDare.value = false
  }

  return {
    currentTopic,
    isFlipping,
    isShuffling,
    showTruthOrDare,
    currentPlayer,
    lastFlippingMemberId,
    activeRoomId,
    progress,
    flipNextCard,
    emergencyPick,
    shuffleCards,
    getNextUnflippedTopic,
    getCurrentPlayer,
    getCurrentTeam,
    getCurrentTeamPlayer,
    getCurrentPlayerName,
    getCurrentPlayerId,
    addScore,
    getUnflippedCount,
    getSortedPlayerScores,
    getSortedTeamScores,
    closeTruthOrDare
  }
}
