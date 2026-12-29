import { ref, shallowRef, computed, onUnmounted } from 'vue';
import {
  FirebaseRoom,
  type GameAction,
  type PlayerRole,
  type RoomData
} from '../game/firebaseNetwork';
import type { RuleSet } from '../game/types';

export function useOnlineRoom(
  databaseURL: string,
  callbacks: {
    onRoomReady: (role: PlayerRole, code: string, ruleSet: RuleSet) => void;
    onMatchStart: (firstTurn: PlayerRole) => void;
    onIncomingAction: (action: GameAction) => void;
    onStatus: (text: string) => void;
  }
) {
  const roomInstance = shallowRef<FirebaseRoom | null>(null);
  const roomId = ref('');
  const myRole = ref<PlayerRole>('host');
  const isMyReady = ref(false);
  const isOpponentReady = ref(false);
  const isGuestJoined = ref(false);
  const copiedLink = ref(false);

  const inviteUrl = computed(() =>
    roomId.value ? `${window.location.origin}${window.location.pathname}?room=${roomId.value}` : ''
  );

  function updateUrlQuery(code: string | null): void {
    const url = new URL(window.location.href);
    if (code) {
      url.searchParams.set('room', code);
    } else {
      url.searchParams.delete('room');
    }
    window.history.replaceState({}, '', url.toString());
  }

  function subscribe(room: FirebaseRoom, isSetupPhase: () => boolean): void {
    room.subscribe((data: RoomData, incomingAction?: GameAction) => {
      isGuestJoined.value = Boolean(data.guestJoined);
      isOpponentReady.value =
        myRole.value === 'host' ? Boolean(data.guestReady) : Boolean(data.hostReady);

      if (isSetupPhase() && data.hostReady && data.guestReady) {
        callbacks.onMatchStart(data.turn || 'host');
      }

      if (incomingAction) {
        callbacks.onIncomingAction(incomingAction);
      }
    });
  }

  async function createRoom(
    ruleSet: RuleSet,
    isSetupPhase: () => boolean
  ): Promise<boolean> {
    if (!databaseURL) {
      callbacks.onStatus('Ошибка: не задан VITE_FIREBASE_DB_URL в настройках проекта.');
      return false;
    }

    leaveRoom();
    const code = Math.random().toString(36).substring(2, 7).toUpperCase();
    const room = new FirebaseRoom(databaseURL, code, 'host');

    callbacks.onStatus('Создание комнаты...');
    await room.createRoom(ruleSet);

    myRole.value = 'host';
    roomId.value = code;
    roomInstance.value = room;
    isMyReady.value = false;
    isOpponentReady.value = false;
    isGuestJoined.value = false;

    updateUrlQuery(code);
    callbacks.onRoomReady('host', code, ruleSet);
    subscribe(room, isSetupPhase);
    return true;
  }

  async function joinRoom(rawCode: string, isSetupPhase: () => boolean): Promise<boolean> {
    const code = rawCode.trim().toUpperCase();
    if (!code) return false;
    if (!databaseURL) {
      callbacks.onStatus('Ошибка: не задан VITE_FIREBASE_DB_URL в настройках проекта.');
      return false;
    }

    leaveRoom();
    const room = new FirebaseRoom(databaseURL, code, 'guest');
    callbacks.onStatus(`Подключение к комнате ${code}...`);

    const roomData = await room.joinRoom();
    if (!roomData) {
      callbacks.onStatus(`Комната ${code} не найдена. Проверьте код или создайте новую.`);
      updateUrlQuery(null);
      return false;
    }

    const roomRuleSet: RuleSet = roomData.ruleSet || 'classic';

    myRole.value = 'guest';
    roomId.value = code;
    roomInstance.value = room;
    isMyReady.value = false;
    isOpponentReady.value = false;
    isGuestJoined.value = true;

    updateUrlQuery(code);
    callbacks.onRoomReady('guest', code, roomRuleSet);
    subscribe(room, isSetupPhase);
    return true;
  }

  function leaveRoom(): void {
    if (roomInstance.value) {
      roomInstance.value.disconnect();
      roomInstance.value = null;
    }
    roomId.value = '';
    isMyReady.value = false;
    isOpponentReady.value = false;
    isGuestJoined.value = false;
    updateUrlQuery(null);
  }

  async function copyInviteLink(): Promise<void> {
    if (!inviteUrl.value) return;
    await navigator.clipboard.writeText(inviteUrl.value);
    copiedLink.value = true;
    setTimeout(() => (copiedLink.value = false), 2000);
  }

  async function confirmReady(): Promise<void> {
    if (!roomInstance.value) return;
    isMyReady.value = true;
    await roomInstance.value.setReady(true);
    callbacks.onStatus(
      isOpponentReady.value ? 'Запуск боя...' : 'Вы готовы! Ожидаем готовности соперника...'
    );
  }

  async function resetForRematch(): Promise<void> {
    if (!roomInstance.value) return;
    isMyReady.value = false;
    isOpponentReady.value = false;
    await roomInstance.value.resetRoom();
  }

  onUnmounted(leaveRoom);

  return {
    roomInstance,
    roomId,
    myRole,
    isMyReady,
    isOpponentReady,
    isGuestJoined,
    copiedLink,
    createRoom,
    joinRoom,
    leaveRoom,
    copyInviteLink,
    confirmReady,
    resetForRematch
  };
}
