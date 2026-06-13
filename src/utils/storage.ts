import type { Room } from '@/types'

const STORAGE_KEY = 'party_topic_bag_rooms'

function migrateRoom(room: any): Room {
  if (!room.gameMode) {
    room.gameMode = 'normal'
  }
  if (room.currentTeamIndex === undefined) {
    room.currentTeamIndex = 0
  }
  if (!room.teams) {
    room.teams = []
  }
  if (!room.playerScores) {
    room.playerScores = {}
  }
  if (!room.teamScores) {
    room.teamScores = {}
  }
  
  if (room.members) {
    room.members.forEach((m: any) => {
      if (!room.playerScores[m.id]) {
        room.playerScores[m.id] = {
          playerId: m.id,
          playerName: m.name,
          score: 0,
          flips: 0,
          correctAnswers: 0
        }
      }
    })
  }
  
  return room as Room
}

export function getRooms(): Room[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY)
    if (!data) return []
    const rooms = JSON.parse(data)
    return rooms.map(migrateRoom)
  } catch {
    return []
  }
}

export function saveRooms(rooms: Room[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rooms))
}

export function getRoomById(id: string): Room | undefined {
  return getRooms().find(room => room.id === id)
}

export function getRoomByCode(code: string): Room | undefined {
  return getRooms().find(room => room.code === code)
}

export function saveRoom(room: Room): void {
  const rooms = getRooms()
  const index = rooms.findIndex(r => r.id === room.id)
  if (index >= 0) {
    rooms[index] = room
  } else {
    rooms.push(room)
  }
  saveRooms(rooms)
}

export function deleteRoom(id: string): void {
  const rooms = getRooms().filter(room => room.id !== id)
  saveRooms(rooms)
}
