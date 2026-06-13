import { ref, computed, onMounted } from 'vue'
import type { Room, Topic, Member, TopicType, Team, GameMode } from '@/types'
import { TOPIC_COLORS, TEAM_PRESETS } from '@/types'
import { 
  getRooms, getRoomById, getRoomByCode, saveRoom, deleteRoom 
} from '@/utils/storage'
import { 
  generateId, generateRoomCode, addDays, getRandomItem, shuffleArray 
} from '@/utils/helpers'
import { AVATAR_EMOJIS } from '@/types'

export function useRoom() {
  const rooms = ref<Room[]>([])
  const currentRoom = ref<Room | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  const loadRooms = () => {
    rooms.value = getRooms()
  }

  const createRoom = (name: string, hostName: string): Room => {
    const now = new Date()
    const expiresAt = addDays(now, 7)
    const hostId = generateId()
    
    const room: Room = {
      id: generateId(),
      name,
      code: generateRoomCode(),
      createdAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
      status: 'preparing',
      gameMode: 'normal',
      currentTurn: 0,
      currentTeamIndex: 0,
      members: [
        {
          id: hostId,
          roomId: '',
          name: hostName,
          avatar: getRandomItem(AVATAR_EMOJIS),
          isHost: true
        }
      ],
      teams: [],
      topics: [],
      shuffledTopics: [],
      playerScores: {},
      teamScores: {}
    }
    
    room.members.forEach(m => m.roomId = room.id)
    saveRoom(room)
    loadRooms()
    return room
  }

  const joinRoomByCode = (code: string, memberName: string): Room | null => {
    const room = getRoomByCode(code.toUpperCase())
    if (!room) {
      error.value = '房间不存在'
      return null
    }
    
    const existingMember = room.members.find(m => m.name === memberName)
    if (existingMember) {
      currentRoom.value = room
      return room
    }
    
    const newMember: Member = {
      id: generateId(),
      roomId: room.id,
      name: memberName,
      avatar: getRandomItem(AVATAR_EMOJIS),
      isHost: false
    }
    
    room.members.push(newMember)
    if (!room.playerScores[newMember.id]) {
      room.playerScores[newMember.id] = {
        playerId: newMember.id,
        playerName: newMember.name,
        score: 0,
        flips: 0,
        correctAnswers: 0
      }
    }
    saveRoom(room)
    loadRooms()
    currentRoom.value = room
    return room
  }

  const setGameMode = (roomId: string, mode: GameMode): boolean => {
    const room = getRoomById(roomId)
    if (!room || room.status !== 'preparing') return false
    
    room.gameMode = mode
    
    if (mode === 'team' && room.teams.length === 0) {
      const preset1 = TEAM_PRESETS[0]
      const preset2 = TEAM_PRESETS[1]
      room.teams = [
        {
          id: generateId(),
          name: preset1.name,
          color: preset1.color,
          emoji: preset1.emoji,
          memberIds: []
        },
        {
          id: generateId(),
          name: preset2.name,
          color: preset2.color,
          emoji: preset2.emoji,
          memberIds: []
        }
      ]
      room.teamScores = {}
      room.teams.forEach(t => {
        room.teamScores[t.id] = 0
      })
    }
    
    saveRoom(room)
    if (currentRoom.value?.id === roomId) {
      currentRoom.value = room
    }
    loadRooms()
    return true
  }

  const addTeam = (roomId: string): Team | null => {
    const room = getRoomById(roomId)
    if (!room || room.status !== 'preparing') return null
    
    if (room.teams.length >= TEAM_PRESETS.length) {
      error.value = '最多支持 6 支队伍'
      return null
    }
    
    const preset = TEAM_PRESETS[room.teams.length]
    const team: Team = {
      id: generateId(),
      name: preset.name,
      color: preset.color,
      emoji: preset.emoji,
      memberIds: []
    }
    
    room.teams.push(team)
    room.teamScores[team.id] = 0
    saveRoom(room)
    
    if (currentRoom.value?.id === roomId) {
      currentRoom.value = room
    }
    loadRooms()
    return team
  }

  const removeTeam = (roomId: string, teamId: string): boolean => {
    const room = getRoomById(roomId)
    if (!room || room.status !== 'preparing') return false
    
    if (room.teams.length <= 2) {
      error.value = '至少需要 2 支队伍'
      return false
    }
    
    room.teams = room.teams.filter(t => t.id !== teamId)
    delete room.teamScores[teamId]
    saveRoom(room)
    
    if (currentRoom.value?.id === roomId) {
      currentRoom.value = room
    }
    loadRooms()
    return true
  }

  const assignMemberToTeam = (roomId: string, memberId: string, teamId: string): boolean => {
    const room = getRoomById(roomId)
    if (!room || room.status !== 'preparing') return false
    
    room.teams.forEach(team => {
      team.memberIds = team.memberIds.filter(id => id !== memberId)
    })
    
    const targetTeam = room.teams.find(t => t.id === teamId)
    if (targetTeam) {
      targetTeam.memberIds.push(memberId)
    }
    
    saveRoom(room)
    if (currentRoom.value?.id === roomId) {
      currentRoom.value = room
    }
    loadRooms()
    return true
  }

  const autoAssignTeams = (roomId: string): boolean => {
    const room = getRoomById(roomId)
    if (!room || room.status !== 'preparing' || room.teams.length < 2) return false
    
    room.teams.forEach(team => {
      team.memberIds = []
    })
    
    const shuffledMembers = shuffleArray([...room.members])
    shuffledMembers.forEach((member, index) => {
      const teamIndex = index % room.teams.length
      room.teams[teamIndex].memberIds.push(member.id)
    })
    
    saveRoom(room)
    if (currentRoom.value?.id === roomId) {
      currentRoom.value = room
    }
    loadRooms()
    return true
  }

  const loadRoom = (id: string): boolean => {
    const room = getRoomById(id)
    if (room) {
      currentRoom.value = room
      return true
    }
    error.value = '房间不存在'
    return false
  }

  const addTopic = (
    roomId: string, 
    content: string, 
    type: TopicType, 
    author: string,
    isAnonymous: boolean = false
  ): Topic | null => {
    const room = getRoomById(roomId)
    if (!room) return null

    const topic: Topic = {
      id: generateId(),
      roomId,
      content,
      type,
      author,
      isAnonymous,
      isFlipped: false,
      createdAt: new Date().toISOString(),
      color: TOPIC_COLORS[type]
    }

    room.topics.push(topic)
    saveRoom(room)
    
    if (currentRoom.value?.id === roomId) {
      currentRoom.value = room
    }
    loadRooms()
    
    return topic
  }

  const removeTopic = (roomId: string, topicId: string): boolean => {
    const room = getRoomById(roomId)
    if (!room) return false

    room.topics = room.topics.filter(t => t.id !== topicId)
    saveRoom(room)
    
    if (currentRoom.value?.id === roomId) {
      currentRoom.value = room
    }
    loadRooms()
    
    return true
  }

  const startGame = (roomId: string): boolean => {
    const room = getRoomById(roomId)
    if (!room || room.topics.length < 1) {
      error.value = '至少需要1个话题才能开始'
      return false
    }

    if (room.gameMode === 'team') {
      const allAssigned = room.members.every(m => 
        room.teams.some(t => t.memberIds.includes(m.id))
      )
      if (!allAssigned) {
        error.value = '请先将所有成员分配到队伍中'
        return false
      }
    }

    room.status = 'playing'
    room.currentTurn = 0
    room.currentTeamIndex = 0
    room.shuffledTopics = shuffleArray(room.topics.map(t => t.id))
    
    room.members.forEach(m => {
      if (!room.playerScores[m.id]) {
        room.playerScores[m.id] = {
          playerId: m.id,
          playerName: m.name,
          score: 0,
          flips: 0,
          correctAnswers: 0
        }
      } else {
        room.playerScores[m.id].score = 0
        room.playerScores[m.id].flips = 0
        room.playerScores[m.id].correctAnswers = 0
      }
    })
    
    if (room.gameMode === 'team') {
      room.teams.forEach(t => {
        room.teamScores[t.id] = 0
      })
    }
    
    saveRoom(room)
    
    if (currentRoom.value?.id === roomId) {
      currentRoom.value = room
    }
    loadRooms()
    
    return true
  }

  const endGame = (roomId: string): boolean => {
    const room = getRoomById(roomId)
    if (!room) return false

    room.status = 'ended'
    saveRoom(room)
    
    if (currentRoom.value?.id === roomId) {
      currentRoom.value = room
    }
    loadRooms()
    
    return true
  }

  const resetGame = (roomId: string): boolean => {
    const room = getRoomById(roomId)
    if (!room) return false

    room.status = 'preparing'
    room.currentTurn = 0
    room.shuffledTopics = []
    room.topics.forEach(t => t.isFlipped = false)
    saveRoom(room)
    
    if (currentRoom.value?.id === roomId) {
      currentRoom.value = room
    }
    loadRooms()
    
    return true
  }

  const removeRoom = (id: string): boolean => {
    deleteRoom(id)
    loadRooms()
    if (currentRoom.value?.id === id) {
      currentRoom.value = null
    }
    return true
  }

  const activeRooms = computed(() => 
    rooms.value.filter(r => r.status !== 'ended')
  )

  onMounted(() => {
    loadRooms()
  })

  return {
    rooms,
    currentRoom,
    loading,
    error,
    activeRooms,
    loadRooms,
    createRoom,
    joinRoomByCode,
    loadRoom,
    addTopic,
    removeTopic,
    startGame,
    endGame,
    resetGame,
    removeRoom,
    setGameMode,
    addTeam,
    removeTeam,
    assignMemberToTeam,
    autoAssignTeams,
  }
}
