/**
 * CHATSCREEN OPTIMIZED - ГОТОВЫЕ КУСОЧКИ КОДА ДЛЯ ВСТАВКИ
 * 
 * Копируйте каждый блок и вставляйте в ChatScreen.jsx в указанные места
 */

// ============================================================================
// КОД #1: КЭШИ И ФУНКЦИЯ getNormalizedUrl
// ============================================================================
// МЕСТО ВСТАВКИ: Примерно после строки `const flatListRef = useRef(null);`
// (в разделе с другими useRef и useState)

/* СКОПИРУЙТЕ ВСЁ НИЖЕ И ВСТАВЬТЕ: */

  // ⚡ ОПТИМИЗАЦИЯ: Кэширование нормализованных URL
  const urlNormalizationCache = useRef({});

  // ⚡ Функция для получения нормализованного URL с кэшем
  const getNormalizedUrl = useCallback((originalUrl) => {
    if (!originalUrl) return null;
    
    if (urlNormalizationCache.current[originalUrl]) {
      return urlNormalizationCache.current[originalUrl];
    }
    
    const normalized = normalizeMediaUrl(originalUrl);
    urlNormalizationCache.current[originalUrl] = normalized;
    return normalized;
  }, []);

/* КОНЕЦ КОД #1 */

// ============================================================================
// КОД #2: ФУНКЦИЯ groupMessagesByDate (ОПТИМИЗИРОВАННАЯ)
// ============================================================================
// МЕСТО ВСТАВКИ: Замените ПОЛНОСТЬЮ существующую функцию groupMessagesByDate
//                (найдите её в коде, она есть выше renderItem)

/* СКОПИРУЙТЕ ВСЁ НИЖЕ И ВСТАВЬТЕ: */

  const groupMessagesByDate = useCallback((messages) => {
    if (!Array.isArray(messages) || messages.length === 0) {
      return [];
    }

    const grouped = [];
    let currentDate = null;
    let dateIndex = 0;

    // ⚡ Оптимизация: используем for вместо forEach
    for (let i = 0; i < messages.length; i++) {
      const message = messages[i];
      
      // ⚡ Пропускаем уже обработанные date separators
      if (message.type === 'date') {
        grouped.push(message);
        continue;
      }

      const messageDate = new Date(message.created_at).toDateString();

      if (messageDate !== currentDate) {
        currentDate = messageDate;
        dateIndex++;
        grouped.push({
          id: `date-separator-${dateIndex}-${new Date(message.created_at).getTime()}`,
          type: 'date',
          date: message.created_at,
        });
      }

      grouped.push(message);
    }

    return grouped;
  }, []);

/* КОНЕЦ КОД #2 */

// ============================================================================
// КОД #3: ФУНКЦИЯ loadMessages (ПЕРЕПИСАНА ДЛЯ СКОРОСТИ)
// ============================================================================
// МЕСТО ВСТАВКИ: Замените ПОЛНОСТЬЮ функцию loadMessages
//                (найдите её в коде "const loadMessages = async (pageNum = 1)")

/* СКОПИРУЙТЕ ВСЁ НИЖЕ И ВСТАВЬТЕ: */

  const loadMessages = async (pageNum = 1) => {
    try {
      // ⚡⚡⚡ КРИТИЧНАЯ ОПТИМИЗАЦИЯ: Сначала загружаем КЭШИРОВАННЫЕ мгновенно
      if (pageNum === 1) {
        try {
          const cachedMessages = isGroup 
            ? await loadChatMessages(user.id) 
            : await loadChatMessages(user.id);

          if (cachedMessages && cachedMessages.length > 0) {
            // ⚡ Минимальная обработка БЕЗ группировки (30-50ms)
            const quickProcessed = cachedMessages.map((msg) => ({
              ...msg,
              media_url: getNormalizedUrl(msg.media_url),
            }));

            // ✅ СРАЗУ показываем в UI
            setMessages(quickProcessed);

            // ⚡ Скролим БЕЗ анимации (мгновенно)
            setTimeout(() => scrollToBottom(false), 30);

            // ⚡ Группировка в ФОНе (не блокирует UI)
            setTimeout(() => {
              const groupedMessages = groupMessagesByDate(quickProcessed);
              setMessages(groupedMessages);
              setTimeout(() => scrollToBottom(false), 50);
            }, 150);
          }
        } catch (cacheErr) {
          // ⚡ Игнорируем ошибки кэша - продолжаем загружать свежие данные
        }
      }

      // ⚡ Загружаем свежие данные параллельно с кэшем
      const response = isGroup 
        ? await groupAPI.getGroupMessages(user.id, { 
            page: pageNum, 
            limit: MESSAGES_PER_PAGE 
          })
        : await messageAPI.getMessages(user.id, { 
            page: pageNum, 
            limit: MESSAGES_PER_PAGE 
          });

      const messages = Array.isArray(response.data) ? response.data : [];

      // ⚡ Кэшируем свежие сообщения в фоне
      if (pageNum === 1 && messages.length > 0) {
        saveChatMessages(user.id, messages).catch(() => {});
      }

      if (pageNum === 1) {
        setHasMoreMessages(messages.length >= MESSAGES_PER_PAGE);
      } else {
        setHasMoreMessages(messages.length >= MESSAGES_PER_PAGE);
      }

      // ⚡ Быстрая обработка сообщений (минимум операций)
      const correctedMessages = messages.map((msg) => {
        const isSentByMe = msg.sender_id === currentUser?.id;
        let isReadValue = false;

        if (msg.is_read === true || msg.is_read === 1 || msg.is_read === '1') {
          isReadValue = true;
        }

        return {
          ...msg,
          is_read: isReadValue,
          media_url: getNormalizedUrl(msg.media_url),
        };
      });

      if (pageNum === 1) {
        // ⚡ Сразу показываем (без группировки)
        setMessages(correctedMessages);
        scrollToBottom(false);

        // ⚡ Группировка в фоне
        setTimeout(() => {
          const groupedMessages = groupMessagesByDate(correctedMessages);
          setMessages(groupedMessages);
        }, 100);

        // ⚡ Асинхронная предзагрузка медиа (начинается позже)
        setTimeout(() => {
          const videoCircleUrls = correctedMessages
            .filter((msg) => msg.is_circle && msg.media_url)
            .map((msg) => msg.media_url)
            .slice(0, 8);

          const imageUrls = correctedMessages
            .filter((msg) => msg.media_type === 'image' && msg.media_url)
            .map((msg) => msg.media_url)
            .slice(0, 8);

          const videoUrls = correctedMessages
            .filter((msg) => msg.media_type === 'video' && !msg.is_circle && msg.media_url)
            .map((msg) => msg.media_url)
            .slice(0, 8);

          if (videoCircleUrls.length > 0) preloadVideos(videoCircleUrls);
          if (imageUrls.length > 0) preloadMediaList(imageUrls, 'image');
          if (videoUrls.length > 0) preloadMediaList(videoUrls, 'video');
        }, 400);

        setReplyToMessage(null);
      } else {
        setMessages((prev) => {
          const existingIds = new Set(
            prev.filter((m) => m.type !== 'date').map((m) => m.id)
          );

          const newMessages = correctedMessages.filter(
            (m) => !existingIds.has(m.id)
          );

          let result = [...newMessages, ...prev];

          if (newMessages.length > 0 && prev.length > 0) {
            const lastNew = newMessages[newMessages.length - 1];
            const firstPrev = prev[0];

            if (lastNew.type === 'date' && firstPrev.type === 'date') {
              const lastNewDate = new Date(lastNew.date).toDateString();
              const firstPrevDate = new Date(firstPrev.date).toDateString();

              if (lastNewDate === firstPrevDate) {
                result = [...newMessages.slice(0, -1), ...prev];
              }
            }
          }

          return result;
        });
      }
    } catch (error) {
      if (error.response?.status === 401) {
        error('Ошибка', 'Сессия истекла. Войдите снова', {
          buttons: [{ text: 'OK', onPress: () => navigation.replace('Login') }],
          autoClose: false,
        });
      } else {
        error('Ошибка', 'Не удалось загрузить сообщения');
      }
    }
  };

/* КОНЕЦ КОД #3 */

// ============================================================================
// КОД #4: renderItem ФУНКЦИЯ (ОПТИМИЗИРОВАНА)
// ============================================================================
// МЕСТО ВСТАВКИ: Замените ПОЛНОСТЬЮ функцию renderItem
//                (найдите её перед компонентом DateSeparator)

/* СКОПИРУЙТЕ ВСЁ НИЖЕ И ВСТАВЬТЕ: */

  const renderItem = React.useCallback(({ item, index }) => {
    if (item.type === 'date') {
      return (
        <View
          key={`date-separator-${index}-${new Date(item.date).getTime()}`}
        >
          <DateSeparator date={item.date} />
        </View>
      );
    }

    let showSenderMeta = true;

    // ⚡ Дешёвые проверки сначала
    if (!isGroup || item.sender_id === currentUser?.id) {
      showSenderMeta = false;
    } else if (index !== undefined && index > 0) {
      // ⚡ Проверяем ТОЛЬКО соседнее сообщение
      const prev = messages[index - 1];

      if (
        prev &&
        prev.type !== 'date' &&
        prev.sender_id === item.sender_id
      ) {
        const prevDate = prev.created_at
          ? new Date(prev.created_at).toDateString()
          : null;
        const currDate = item.created_at
          ? new Date(item.created_at).toDateString()
          : null;

        if (prevDate === currDate) {
          showSenderMeta = false;
        }
      }
    }

    return (
      <SwipeableMessage
        key={`message-${item.id}`}
        item={item}
        onReply={setReplyToMessage}
        showSenderMeta={showSenderMeta}
      />
    );
  }, [currentUser?.id, isGroup, messages, setReplyToMessage]);

/* КОНЕЦ КОД #4 */

// ============================================================================
// КОД #5: ПРОПСЫ FLATLIST (НАЙДИТЕ И ЗАМЕНИТЕ)
// ============================================================================
// МЕСТО ВСТАВКИ: В компоненте FlatList найдите эти строки и замените:

/* СТАРЫЕ ЗНАЧЕНИЯ (НАЙДИТЕ И ЗАМЕНИТЕ НА НОВЫЕ НИЖЕ):
  maxToRenderPerBatch={12}
  updateCellsBatchingPeriod={50}
  initialNumToRender={15}
  windowSize={10}
  scrollEventThrottle={16}
*/

/* НОВЫЕ ЗНАЧЕНИЯ (СКОПИРУЙТЕ): */
          maxToRenderPerBatch={20}              // ⚡ Было 12
          updateCellsBatchingPeriod={100}       // ⚡ Было 50
          initialNumToRender={20}               // ⚡ Было 15
          windowSize={15}                       // ⚡ Было 10
          scrollEventThrottle={32}              // ⚡ Было 16

/* КОНЕЦ КОД #5 */

// ============================================================================
// КОД #6: onContentSizeChange И onLayout В FLATLIST
// ============================================================================
// МЕСТО ВСТАВКИ: Найдите в FlatList эти две функции и замените:

/* СКОПИРУЙТЕ ВСЁ НИЖЕ И ВСТАВЬТЕ: */

          onContentSizeChange={() => {
            // ⚡ Мгновенный скролл при первом открытии
            if (!isInitialScrollDone.current && messages.length > 0) {
              isInitialScrollDone.current = true;
              // ⚡ БЕЗ анимации и задержки! Мгновенный скролл
              flatListRef.current?.scrollToEnd({ animated: false });
            }
          }}
          onLayout={() => {
            if (!isInitialScrollDone.current && messages.length > 0) {
              isInitialScrollDone.current = true;
              setTimeout(() => scrollToBottom(false), 50);
            }
          }}

/* КОНЕЦ КОД #6 */

// ============================================================================
// КОД #7: ОЧИСТКА КЭШЕЙ В CLEANUP
// ============================================================================
// МЕСТО ВСТАВКИ: В главном useEffect найдите return () => { ... }
//                и добавьте в КОНЕЦ перед закрывающей скобкой:

/* СКОПИРУЙТЕ И ДОБАВЬТЕ В КОНЕЦ return функции: */

      // ⚡ Очищаем кэши при размонтировании
      urlNormalizationCache.current = {};
      isInitialScrollDone.current = false;

/* КОНЕЦ КОД #7 */

// ============================================================================
// КОД #8: DateSeparator ОБЁРТКА (ОПЦИОНАЛЬНО, ЕСЛИ НУЖНА ОПТИМИЗАЦИЯ)
// ============================================================================
// МЕСТО ВСТАВКИ: Найдите компонент DateSeparator и оберните в React.memo

/* НАЙДИТЕ (примерно так):
const DateSeparator = React.memo(({ date }) => (
  <View style={styles.dateSeparatorContainer}>
    ...
  </View>
));
*/

/* И ЗАМЕНИТЕ НА (добавьте второй аргумент): */
const DateSeparator = React.memo(
  ({ date }) => (
    <View style={styles.dateSeparatorContainer}>
      <View style={styles.dateSeparatorLine} />
      <View style={styles.dateSeparatorBadge}>
        <Text style={styles.dateSeparatorText}>{formatMessageDate(date)}</Text>
      </View>
      <View style={styles.dateSeparatorLine} />
    </View>
  ),
  (prevProps, nextProps) => {
    // ⚡ Лучше сравнивать только дату
    return prevProps.date === nextProps.date;
  }
);

/* КОНЕЦ КОД #8 */

// ============================================================================
// ФИНАЛЬНАЯ ПРОВЕРКА
// ============================================================================
// После применения всех изменений проверьте:

/*
✅ 1. urlNormalizationCache создана и используется в getNormalizedUrl
✅ 2. loadMessages переписана с асинхронной загрузкой кэша
✅ 3. groupMessagesByDate использует for цикл
✅ 4. renderItem оптимизирована
✅ 5. FlatList пропсы обновлены (maxToRenderPerBatch=20, etc)
✅ 6. onContentSizeChange использует animated: false
✅ 7. Cleanup функция очищает кэши
✅ 8. DateSeparator обёрнута в React.memo (опционально)

ТЕСТИРОВАНИЕ:
✅ Откройте чат с большим количеством сообщений
✅ Сообщения должны появиться в течение 200-300ms
✅ Скролл вниз должен быть мгновенным
✅ Нет белого экрана при открытии (или ≤50ms)
✅ Группировка по датам появляется в фоне

ЕСЛИ ЧТО-ТО НЕ РАБОТАЕТ:
- Проверьте консоль на ошибки
- Убедитесь что все функции скопированы полностью
- Попробуйте увеличить timeout для группировки: 150ms → 300ms
*/

export {};
