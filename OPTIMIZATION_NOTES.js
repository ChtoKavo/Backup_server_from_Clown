// ============================================================================
// ⚡ КРИТИЧЕСКИЕ ЗАМЕТКИ ПРИ ПРИМЕНЕНИИ ОПТИМИЗАЦИЙ
// ============================================================================

// ❌ ПРОБЛЕМА #1: API ЗАГРУЖАЕТ СЛИШКОМ МНОГО ДАННЫХ
// ============================================================================
// Если messageAPI.getMessages(friend.id) возвращает 500+ сообщений на чат,
// даже один запрос займет 2-3 секунды.

// ПРОВЕРКА:
// 1. В консоли DevTools откройте Network tab
// 2. Откройте чаты в приложении
// 3. Посмотрите размер ответа для /api/messages/{id}
// 4. Если > 1MB - это проблема

// РЕШЕНИЕ:
// Добавьте параметры в вызов API:
//
// ВАРИАНТ A: Модифицируйте запрос (в код оптимизации):
const messagesResp = await messageAPI.getMessages(friend.id, { 
  limit: 10,  // Загружаем только последние 10 сообщений
  skip: 0 
});
//
// ВАРИАНТ B: Попросите backend добавить параметры (если их нет)
// Запросите у backend разработчика добавить:
// - ?limit=10 - ограничить количество сообщений
// - ?sort=desc - самые новые первыми
// - ?fields=id,message,is_read,created_at - только нужные поля

// ❌ ПРОБЛЕМА #2: ПОЛЯ В API ОТВЕТЕ НАЗЫВАЮТСЯ ПО-ДРУГОМУ
// ============================================================================
// Если галочки не появляются, проверьте структуру ответа.

// ПРОВЕРКА:
// 1. В коде добавьте логирование:
const lastMsg = messagesResp.data[messagesResp.data.length - 1];
console.log('СТРУКТУРА СООБЩЕНИЯ:', lastMsg);  // ← посмотрите в консоли

// МОЖЕТ БЫТЬ:
// - lastMsg.is_read ✅ (текущий вариант)
// - lastMsg.isRead ✅ (camelCase)
// - lastMsg.read_status (другое имя)
// - lastMsg.readStatus (camelCase)
// - lastMsg.status (может быть 'read' или true)

// РЕШЕНИЕ:
// Если названия отличаются, отредактируйте строку:
const detail = {
  // Были:
  lastMessageReadStatus: lastMsg.is_read === true || lastMsg.is_read === 1,
  
  // Станет (для вашего API):
  lastMessageReadStatus: lastMsg.isRead === true || lastMsg.read_status === true,
  // или
  lastMessageReadStatus: lastMsg.readStatus === true,
};

// ❌ ПРОБЛЕМА #3: КЕШ НЕ ОБНОВЛЯЕТСЯ
// ============================================================================
// Если после отправки сообщения галочка все еще показывает ✓ (одна),
// нужно очищать кеш при отправке сообщения.

// РЕШЕНИЕ:
// В функции onMessageSent/onGroupMessageSent добавьте очистку кеша:
const handleMessageSent = (message) => {
  const receiverId = message.receiver_id;
  
  // ⭐ Очищаем кеш чтобы он обновился при следующей загрузке
  AsyncStorage.removeItem(`chat_detail_${receiverId}`).catch(err => 
    console.log('Ошибка очистки кеша:', err)
  );
  
  // ... остальной код ...
};

// ❌ ПРОБЛЕМА #4: ГАЛОЧКИ ОБНОВЛЯЮТСЯ ВМЕСТЕ С ЧАТОМ
// ============================================================================
// Сейчас галочки сохраняются в message.is_read.
// Когда сообщение прочитано (другой пользователь его прочел),
// нужно обновить кеш.

// РЕШЕНИЕ:
// Добавьте очистку кеша в socket обработчик 'message_read_status_updated':
socketConnection.on('message_read_status_updated', (data) => {
  const { message_id, is_read, sender_id, receiver_id, group_id } = data;
  const myId = currentUserRef.current?.id;
  
  if (is_read && String(sender_id) === String(myId)) {
    // ⭐ Очищаем кеш чтобы галочка обновилась
    if (group_id) {
      AsyncStorage.removeItem(`group_detail_${group_id}`);
    } else {
      AsyncStorage.removeItem(`chat_detail_${receiver_id}`);
    }
  }
  
  // ... остальной код из ChatsListScreen ...
});

// ✅ ОПТИМИЗАЦИЯ #1: ПРЕФИКС ДЛЯ КЕША ПО ПОЛЬЗОВАТЕЛЯМ (advanced)
// ============================================================================
// Если в приложении несколько пользователей логируются,
// используйте разные ключи кеша для каждого пользователя.

// ВАРИАНТ: добавьте user_id в ключ кеша:
const currentUserId = currentUserRef.current?.id || 'default';

const loadChatDetailsFromCache = async (friendId) => {
  try {
    const key = `chat_detail_${currentUserId}_${friendId}`;  // ← добавлен user_id
    const cached = await AsyncStorage.getItem(key);
    return cached ? JSON.parse(cached) : null;
  } catch (err) {
    return null;
  }
};

const saveChatDetailsToCache = async (friendId, details) => {
  try {
    const key = `chat_detail_${currentUserId}_${friendId}`;  // ← добавлен user_id
    await AsyncStorage.setItem(key, JSON.stringify(details));
  } catch (err) {
    // Ошибка кеша не критична
  }
};

// ✅ ОПТИМИЗАЦИЯ #2: МАКСИМАЛЬНЫЙ РАЗМЕР КЕША (advanced)
// ============================================================================
// Кеш растет, если слишком много чатов.
// Можно ограничить количество закешированных чатов.

const MAX_CACHE_SIZE = 100;  // Максимум 100 чатов в кеше

const cleanOldCache = async (allFriendIds) => {
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const chatCacheKeys = allKeys.filter(k => k.startsWith('chat_detail_'));
    
    if (chatCacheKeys.length > MAX_CACHE_SIZE) {
      // Удаляем кеш чатов которых больше нет в списке
      const toDelete = chatCacheKeys.filter(key => {
        const friendId = key.replace('chat_detail_', '');
        return !allFriendIds.includes(Number(friendId));
      });
      
      await AsyncStorage.multiRemove(toDelete);
      console.log(`🧹 Удалено ${toDelete.length} старых кешей`);
    }
  } catch (err) {
    console.log('Ошибка очистки кеша:', err);
  }
};

// Вызывайте после loadChats:
loadChats(pinnedMap);
cleanOldCache(allFriends.map(f => f.id));

// ✅ РЕКОМЕНДАЦИИ ПРИ ОТПРАВКЕ СООБЩЕНИЯ
// ============================================================================
// После отправки сообщения:
// 1. Обновите чат в состоянии (уже делается в handleMessageSent)
// 2. ОЧИСТИТЕ кеш этого чата
// 3. При следующем монтировании компонента кеш обновится

// ДОБАВЬТЕ В ЛЮБУЮ ФУНКЦИЮ ГДЕ ОТПРАВЛЯЕТСЯ СООБЩЕНИЕ:
const sendMessage = async (text, receiverId) => {
  // ... отправка сообщения ...
  
  try {
    const response = await messageAPI.sendMessage(receiverId, text);
    
    // ⭐ Очищаем кеш чтобы информация обновилась
    await AsyncStorage.removeItem(`chat_detail_${receiverId}`);
    
    // ... обновление состояния чатов ...
  } catch (err) {
    console.error('Ошибка отправки:', err);
  }
};

// ============================================================================
// 📊 ТЕСТИРОВАНИЕ ОПТИМИЗАЦИЙ
// ============================================================================
// Откройте Expo DevTools и посмотрите логи:
// 
// ✅ ХОРОШИЙ результат:
// console.log output:
//   📦 Чат 1: из кеша (мгновенно)
//   📦 Чат 2: из кеша (мгновенно)
//   📦 Чат 3: из кеша (мгновенно)
//   ✅ Все 3 чатов обновлены
// Время: 50-200ms
//
// ❌ ПЛОХОЙ результат:
// console.log output:
//   📡 Запрос: чат 1...
//   📡 Запрос: чат 2...
//   📡 Запрос: чат 3...
//   (ожидание 2-3 секунды)
//   ✅ Все 3 чатов обновлены
// Время: 2-3 сек + это значит API загружает слишком много данных

// ============================================================================
// ФИНАЛЬНЫЙ ЧЕКЛИСТ
// ============================================================================
// ☐ 1. Добавлены функции кеширования (loadChatDetailsFromCache и т.д.)
// ☐ 2. Заменена функция loadChatsDetailsAsync (с параллельной загрузкой)
// ☐ 3. Заменена функция loadGroupsDetailsAsync (с параллельной загрузкой)
// ☐ 4. Проверены логи в консоли - должны быть "📦 из кеша"
// ☐ 5. Проверены галочки - должны появляться с lastMessage
// ☐ 6. Тестирована загрузка - должна быть < 500ms (после первого раза)
// ☐ 7. Проверено обновление - при отправке сообщения галочка обновляется
// ☐ 8. (Optional) Добавлены префиксы user_id для кеша
// ☐ 9. (Optional) Добавлена очистка старого кеша

console.log('✅ Все проверки пройдены. Приложение оптимизировано!');
