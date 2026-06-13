<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useRoom } from '@/composables/useRoom'
import { useGame } from '@/composables/useGame'
import { useExpire } from '@/composables/useExpire'
import FlipCard from '@/components/FlipCard.vue'
import MemberAvatar from '@/components/MemberAvatar.vue'

const route = useRoute()
const router = useRouter()
const { currentRoom, resetGame, endGame, loadRooms, loadRoom } = useRoom()
const { 
  currentTopic, 
  isFlipping, 
  isShuffling, 
  showTruthOrDare, 
  currentPlayer,
  progress,
  flipNextCard, 
  emergencyPick, 
  shuffleCards,
  getCurrentPlayerName,
  getCurrentTeam,
  addScore,
  getUnflippedCount,
  getSortedPlayerScores,
  getSortedTeamScores,
  closeTruthOrDare,
  activeRoomId
} = useGame()
const { isRoomExpired } = useExpire()

const roomId = computed(() => route.params.id as string)
const showEndConfirm = ref(false)
const showResetConfirm = ref(false)
const showScoreboard = ref(false)
const lastScoreChange = ref<{ points: number; show: boolean }>({ points: 0, show: false })

const currentPlayerName = computed(() => {
  if (currentRoom.value) {
    return getCurrentPlayerName(currentRoom.value)
  }
  return ''
})

const hasUnflippedTopics = computed(() => {
  return getUnflippedCount(roomId.value) > 0
})

const isTeamMode = computed(() => currentRoom.value?.gameMode === 'team')

const currentTeam = computed(() => {
  if (!currentRoom.value) return undefined
  return getCurrentTeam(currentRoom.value)
})

const sortedTeamScores = computed(() => {
  if (!currentRoom.value) return []
  return getSortedTeamScores(currentRoom.value)
})

const sortedPlayerScores = computed(() => {
  if (!currentRoom.value) return []
  return getSortedPlayerScores(currentRoom.value)
})

const getMemberById = (id: string) => {
  return currentRoom.value?.members.find(m => m.id === id)
}

onMounted(() => {
  loadRooms()
  const success = loadRoom(roomId.value)
  if (!success) {
    router.push('/')
    return
  }
  
  if (currentRoom.value && isRoomExpired(currentRoom.value.expiresAt)) {
    alert('房间已过期，话题已自动消失')
    router.push('/')
    return
  }

  activeRoomId.value = roomId.value
})

const handleFlipCard = () => {
  if (isFlipping.value || isShuffling.value) return
  
  const topic = flipNextCard(roomId.value)
  if (!topic) {
    alert('所有话题都聊完了！点急救试试吧～')
  }
  loadRoom(roomId.value)
}

const handleEmergency = () => {
  if (isFlipping.value || isShuffling.value) return
  
  const topic = emergencyPick(roomId.value)
  if (topic) {
    currentTopic.value = topic
    showTruthOrDare.value = true
  }
  loadRoom(roomId.value)
}

const handleShuffle = () => {
  if (isFlipping.value || isShuffling.value) return
  
  if (confirm('重新洗牌会重置所有话题，确定吗？')) {
    shuffleCards(roomId.value)
    loadRoom(roomId.value)
  }
}

const handleEndGame = () => {
  if (confirm('确定要结束游戏吗？')) {
    endGame(roomId.value)
    showEndConfirm.value = false
    router.push(`/room/${roomId.value}`)
  }
}

const handleResetGame = () => {
  if (confirm('确定要重新开始吗？所有话题和分数会被重置。')) {
    resetGame(roomId.value)
    showResetConfirm.value = false
    router.push(`/room/${roomId.value}`)
  }
}

const goBack = () => {
  router.push(`/room/${roomId.value}`)
}

const handleChoice = (choice: 'talk' | 'truth' | 'dare') => {
  closeTruthOrDare()
  if (choice === 'dare') {
    alert('大胆去做吧！记得拍视频留证据 📸')
  } else if (choice === 'truth') {
    alert('说真话的孩子运气不会太差 👀')
  }
}

const handleAddScore = (points: number) => {
  addScore(roomId.value, points)
  lastScoreChange.value = { points, show: true }
  setTimeout(() => {
    lastScoreChange.value.show = false
  }, 1000)
  
  loadRooms()
  loadRoom(roomId.value)
}
</script>

<template>
  <div 
    v-if="currentRoom"
    class="game-page min-h-screen bg-gradient-to-br from-indigo-900 via-purple-900 to-pink-900 text-white"
  >
    <div class="fixed inset-0 overflow-hidden pointer-events-none">
      <div class="absolute top-10 left-10 text-6xl opacity-20 animate-pulse">✨</div>
      <div class="absolute top-20 right-20 text-5xl opacity-20 animate-pulse" style="animation-delay: 0.5s">🌟</div>
      <div class="absolute bottom-20 left-20 text-5xl opacity-20 animate-pulse" style="animation-delay: 1s">💫</div>
      <div class="absolute bottom-10 right-10 text-6xl opacity-20 animate-pulse" style="animation-delay: 1.5s">🎆</div>
    </div>

    <div class="relative z-10 max-w-4xl mx-auto px-4 py-6">
      <div class="flex items-center justify-between mb-6">
        <button 
          class="flex items-center gap-2 text-white/80 hover:text-white transition-colors"
          @click="goBack"
        >
          <span>←</span>
          <span>返回房间</span>
        </button>
        
        <div class="text-center">
          <h1 class="text-xl font-bold">{{ currentRoom.name }}</h1>
          <div class="text-sm text-white/60">
            🎴 {{ isTeamMode ? '分组对抗' : '轮流模式' }}
          </div>
        </div>
        
        <button 
          class="text-white/80 hover:text-white transition-colors text-sm"
          @click="showScoreboard = true"
        >
          🏆 排行榜
        </button>
      </div>

      <div v-if="isTeamMode" class="mb-6">
        <div class="flex justify-center gap-4 mb-4">
          <div 
            v-for="team in sortedTeamScores" 
            :key="team.id"
            class="bg-white/10 backdrop-blur-md rounded-2xl px-6 py-3 min-w-[120px] text-center transition-all"
            :class="{
              'ring-2 ring-white/50 scale-105': currentTeam?.id === team.id
            }"
          >
            <div class="text-2xl mb-1">{{ team.emoji }}</div>
            <div class="text-sm font-medium" :style="{ color: team.color }">{{ team.name }}</div>
            <div class="text-2xl font-bold mt-1">{{ team.score }}</div>
            <div class="text-xs text-white/60">分</div>
          </div>
        </div>
        
        <div v-if="currentTeam" class="text-center mb-2">
          <span class="text-white/80">当前轮到：</span>
          <span class="font-bold text-lg" :style="{ color: currentTeam.color }">
            {{ currentTeam.emoji }} {{ currentTeam.name }}
          </span>
        </div>
      </div>

      <div class="bg-white/10 backdrop-blur-md rounded-2xl p-4 mb-6">
        <div class="flex justify-between items-center mb-2">
          <span class="text-sm text-white/80">游戏进度</span>
          <span class="text-sm font-mono">{{ progress.flipped }} / {{ progress.total }}</span>
        </div>
        <div class="h-3 bg-white/20 rounded-full overflow-hidden">
          <div 
            class="h-full bg-gradient-to-r from-green-400 to-teal-400 rounded-full transition-all duration-500"
            :style="{ width: `${progress.percentage}%` }"
          ></div>
        </div>
        <div class="mt-2 text-right text-xs text-white/60">
          {{ progress.percentage }}% 完成
        </div>
      </div>

      <div class="mb-8">
        <h3 class="text-sm font-medium text-white/80 mb-3 text-center flex items-center justify-center gap-2">
          <span>👥</span> 
          {{ isTeamMode ? '队伍成员' : '轮流顺序' }}
        </h3>
        
        <div v-if="!isTeamMode" class="flex justify-center flex-wrap gap-2">
          <div 
            v-for="(member, index) in currentRoom.members" 
            :key="member.id"
            class="relative"
          >
            <div 
              class="transition-all duration-300"
              :class="{
                'scale-110': index === (currentRoom.currentTurn % currentRoom.members.length)
              }"
            >
              <MemberAvatar 
                :name="member.name"
                :avatar="member.avatar"
                :is-host="member.isHost"
                size="sm"
              />
            </div>
            <div 
              v-if="index === (currentRoom.currentTurn % currentRoom.members.length)"
              class="absolute -top-2 left-1/2 transform -translate-x-1/2 text-lg animate-bounce"
            >
              👇
            </div>
          </div>
        </div>

        <div v-else class="flex justify-center flex-wrap gap-4">
          <div 
            v-for="team in currentRoom.teams" 
            :key="team.id"
            class="bg-white/5 rounded-xl p-3 min-w-[150px]"
          >
            <div class="text-center mb-2">
              <span class="text-lg">{{ team.emoji }}</span>
              <span class="text-sm font-medium ml-1" :style="{ color: team.color }">{{ team.name }}</span>
            </div>
            <div class="flex flex-wrap justify-center gap-1">
              <div 
                v-for="memberId in team.memberIds" 
                :key="memberId"
                class="relative"
              >
                <div 
                  class="transition-all duration-300"
                  :class="{
                    'scale-110 ring-2 ring-white rounded-full': currentTeam?.id === team.id && getCurrentPlayerName(currentRoom) === getMemberById(memberId)?.name
                  }"
                >
                  <MemberAvatar 
                    :name="getMemberById(memberId)?.name || ''"
                    :avatar="getMemberById(memberId)?.avatar || '😀'"
                    size="sm"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div 
        class="relative mb-8 cursor-pointer select-none"
        @click="handleFlipCard"
        :class="{ 'pointer-events-none': isFlipping || isShuffling }"
      >
        <FlipCard 
          :topic="currentTopic"
          :is-flipping="isFlipping"
          :player-name="currentPlayerName"
          :team-color="currentTeam?.color"
        />
        
        <div 
          v-if="isShuffling"
          class="absolute inset-0 flex items-center justify-center bg-black/50 rounded-3xl"
        >
          <div class="text-center">
            <div class="text-5xl animate-spin mb-2">🎴</div>
            <div class="text-xl font-bold">洗牌中...</div>
          </div>
        </div>

        <transition name="score-pop">
          <div 
            v-if="lastScoreChange.show"
            class="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-5xl font-bold pointer-events-none"
            :class="lastScoreChange.points > 0 ? 'text-green-400' : 'text-red-400'"
          >
            {{ lastScoreChange.points > 0 ? '+' : '' }}{{ lastScoreChange.points }}
          </div>
        </transition>
      </div>

      <div class="grid grid-cols-3 gap-3 mb-6">
        <button 
          class="px-4 py-4 bg-white/10 backdrop-blur-md rounded-2xl hover:bg-white/20 transition-all flex flex-col items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
          :disabled="!hasUnflippedTopics || isFlipping || isShuffling"
          @click="handleFlipCard"
        >
          <span class="text-3xl">🎴</span>
          <span class="text-sm font-medium">翻牌</span>
        </button>
        
        <button 
          class="px-4 py-4 bg-gradient-to-br from-yellow-500 to-orange-500 rounded-2xl hover:opacity-90 transition-all flex flex-col items-center gap-1 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
          :disabled="isFlipping || isShuffling"
          @click="handleEmergency"
        >
          <span class="text-3xl animate-pulse">🆘</span>
          <span class="text-sm font-medium">急救</span>
        </button>
        
        <button 
          class="px-4 py-4 bg-white/10 backdrop-blur-md rounded-2xl hover:bg-white/20 transition-all flex flex-col items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
          :disabled="isFlipping || isShuffling"
          @click="handleShuffle"
        >
          <span class="text-3xl">🔄</span>
          <span class="text-sm font-medium">重洗</span>
        </button>
      </div>

      <div v-if="isTeamMode" class="mb-6">
        <div class="bg-white/10 backdrop-blur-md rounded-2xl p-4">
          <h3 class="text-sm font-medium text-white/80 mb-3 text-center">⚡ 快速加分</h3>
          <div class="grid grid-cols-4 gap-2">
            <button 
              class="py-3 bg-green-500/30 hover:bg-green-500/50 rounded-xl transition-all text-sm font-medium"
              @click="handleAddScore(1)"
            >
              +1
            </button>
            <button 
              class="py-3 bg-green-500/30 hover:bg-green-500/50 rounded-xl transition-all text-sm font-medium"
              @click="handleAddScore(3)"
            >
              +3
            </button>
            <button 
              class="py-3 bg-green-500/30 hover:bg-green-500/50 rounded-xl transition-all text-sm font-medium"
              @click="handleAddScore(5)"
            >
              +5
            </button>
            <button 
              class="py-3 bg-green-500/30 hover:bg-green-500/50 rounded-xl transition-all text-sm font-medium"
              @click="handleAddScore(10)"
            >
              +10
            </button>
          </div>
          <div class="grid grid-cols-2 gap-2 mt-2">
            <button 
              class="py-2 bg-red-500/30 hover:bg-red-500/50 rounded-xl transition-all text-sm"
              @click="handleAddScore(-1)"
            >
              -1 扣分
            </button>
            <button 
              class="py-2 bg-red-500/30 hover:bg-red-500/50 rounded-xl transition-all text-sm"
              @click="handleAddScore(-3)"
            >
              -3 扣分
            </button>
          </div>
        </div>
      </div>

      <div class="flex gap-3">
        <button 
          class="flex-1 px-4 py-3 bg-white/10 backdrop-blur-md rounded-xl hover:bg-white/20 transition-all text-sm"
          @click="showResetConfirm = true"
        >
          🔄 重新开始
        </button>
        <button 
          class="flex-1 px-4 py-3 bg-red-500/80 hover:bg-red-500 rounded-xl transition-all text-sm"
          @click="showEndConfirm = true"
        >
          ⏹️ 结束游戏
        </button>
      </div>
    </div>

    <div 
      v-if="showTruthOrDare && currentTopic"
      class="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4"
    >
      <div class="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl text-center">
        <div class="text-5xl mb-4">🎯</div>
        <h3 class="text-xl font-bold text-gray-800 mb-2">
          轮到 {{ currentPlayer }} 啦！
        </h3>
        <p class="text-gray-600 mb-6">
          翻到了：<span class="font-medium">{{ currentTopic.content }}</span>
        </p>
        
        <p class="text-sm text-gray-500 mb-4">请选择：</p>
        
        <div class="space-y-3">
          <button 
            class="w-full px-6 py-4 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-xl font-medium hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
            @click="handleChoice('talk')"
          >
            <span class="text-xl">💬</span>
            聊聊这个话题
          </button>
          
          <button 
            class="w-full px-6 py-4 bg-gradient-to-r from-blue-500 to-cyan-500 text-white rounded-xl font-medium hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
            @click="handleChoice('truth')"
          >
            <span class="text-xl">🤥</span>
            真心话
          </button>
          
          <button 
            class="w-full px-6 py-4 bg-gradient-to-r from-orange-500 to-red-500 text-white rounded-xl font-medium hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
            @click="handleChoice('dare')"
          >
            <span class="text-xl">🎲</span>
            大冒险
          </button>
        </div>

        <div v-if="isTeamMode" class="mt-4 pt-4 border-t border-gray-100">
          <p class="text-xs text-gray-400 mb-2">回答得怎么样？</p>
          <div class="flex gap-2 justify-center">
            <button 
              class="px-4 py-2 bg-green-100 text-green-600 rounded-lg text-sm hover:bg-green-200 transition-colors"
              @click="handleAddScore(3); closeTruthOrDare()"
            >
              +3 很棒！
            </button>
            <button 
              class="px-4 py-2 bg-yellow-100 text-yellow-600 rounded-lg text-sm hover:bg-yellow-200 transition-colors"
              @click="handleAddScore(1); closeTruthOrDare()"
            >
              +1 还行
            </button>
            <button 
              class="px-4 py-2 bg-gray-100 text-gray-600 rounded-lg text-sm hover:bg-gray-200 transition-colors"
              @click="closeTruthOrDare()"
            >
              跳过
            </button>
          </div>
        </div>
        
        <button 
          v-if="!isTeamMode"
          class="mt-4 text-sm text-gray-400 hover:text-gray-600"
          @click="closeTruthOrDare"
        >
          跳过
        </button>
      </div>
    </div>

    <div 
      v-if="showScoreboard && currentRoom"
      class="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4"
      @click.self="showScoreboard = false"
    >
      <div class="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl max-h-[80vh] overflow-y-auto">
        <h2 class="text-xl font-bold text-gray-800 mb-4 text-center">🏆 排行榜</h2>
        
        <div v-if="isTeamMode" class="mb-6">
          <h3 class="text-sm font-medium text-gray-500 mb-3">队伍排名</h3>
          <div class="space-y-2">
            <div 
              v-for="(team, index) in sortedTeamScores" 
              :key="team.id"
              class="flex items-center justify-between p-3 rounded-xl"
              :class="{
                'bg-yellow-50': index === 0,
                'bg-gray-50': index > 0
              }"
            >
              <div class="flex items-center gap-3">
                <span class="text-lg font-bold text-gray-400 w-6">{{ index + 1 }}</span>
                <span class="text-2xl">{{ team.emoji }}</span>
                <span class="font-medium" :style="{ color: team.color }">{{ team.name }}</span>
              </div>
              <span class="font-bold text-lg text-gray-800">{{ team.score }} 分</span>
            </div>
          </div>
        </div>

        <div>
          <h3 class="text-sm font-medium text-gray-500 mb-3">个人表现</h3>
          <div class="space-y-2">
            <div 
              v-for="(player, index) in sortedPlayerScores" 
              :key="player.playerId"
              class="flex items-center justify-between p-3 rounded-xl"
              :class="{
                'bg-yellow-50': index === 0,
                'bg-gray-50': index > 0
              }"
            >
              <div class="flex items-center gap-3">
                <span class="text-lg font-bold text-gray-400 w-6">{{ index + 1 }}</span>
                <span class="text-xl">{{ getMemberById(player.playerId)?.avatar || '😀' }}</span>
                <div>
                  <div class="font-medium text-gray-800">{{ player.playerName }}</div>
                  <div class="text-xs text-gray-400">翻牌 {{ player.flips }} 次</div>
                </div>
              </div>
              <span class="font-bold text-lg text-gray-800">{{ player.score }} 分</span>
            </div>
          </div>
        </div>
        
        <button 
          class="w-full mt-6 px-6 py-3 bg-gray-100 text-gray-600 rounded-xl font-medium hover:bg-gray-200 transition-colors"
          @click="showScoreboard = false"
        >
          关闭
        </button>
      </div>
    </div>

    <div 
      v-if="showEndConfirm"
      class="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      @click.self="showEndConfirm = false"
    >
      <div class="bg-white rounded-3xl p-6 w-full max-w-sm shadow-2xl text-center">
        <div class="text-5xl mb-4">😢</div>
        <h3 class="text-xl font-bold text-gray-800 mb-2">结束游戏？</h3>
        <p class="text-gray-500 text-sm mb-6">
          结束后可以回到房间查看聊过的话题
        </p>
        
        <div class="flex gap-3">
          <button 
            class="flex-1 px-4 py-3 bg-gray-100 text-gray-600 rounded-xl font-medium hover:bg-gray-200 transition-colors"
            @click="showEndConfirm = false"
          >
            继续玩
          </button>
          <button 
            class="flex-1 px-4 py-3 bg-red-500 text-white rounded-xl font-medium hover:opacity-90 transition-opacity"
            @click="handleEndGame"
          >
            结束
          </button>
        </div>
      </div>
    </div>

    <div 
      v-if="showResetConfirm"
      class="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      @click.self="showResetConfirm = false"
    >
      <div class="bg-white rounded-3xl p-6 w-full max-w-sm shadow-2xl text-center">
        <div class="text-5xl mb-4">🔄</div>
        <h3 class="text-xl font-bold text-gray-800 mb-2">重新开始？</h3>
        <p class="text-gray-500 text-sm mb-6">
          所有话题和分数会被重置
        </p>
        
        <div class="flex gap-3">
          <button 
            class="flex-1 px-4 py-3 bg-gray-100 text-gray-600 rounded-xl font-medium hover:bg-gray-200 transition-colors"
            @click="showResetConfirm = false"
          >
            取消
          </button>
          <button 
            class="flex-1 px-4 py-3 bg-purple-500 text-white rounded-xl font-medium hover:opacity-90 transition-opacity"
            @click="handleResetGame"
          >
            重新开始
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.score-pop-enter-active,
.score-pop-leave-active {
  transition: all 0.5s ease-out;
}

.score-pop-enter-from,
.score-pop-leave-to {
  opacity: 0;
  transform: translate(-50%, -50%) scale(0.5);
}

.score-pop-enter-to,
.score-pop-leave-from {
  opacity: 1;
  transform: translate(-50%, -80%) scale(1.2);
}
</style>
