import type { Messages } from "./en";

function plural(count: number, one: string, few: string, many: string) {
  const n10 = count % 10;
  const n100 = count % 100;
  if (n10 === 1 && n100 !== 11) return one;
  if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
  return many;
}

export const ru: Messages = {
  appName: "Genre Box",
  storageUnavailable: "Этот браузер не может сохранить вашу работу, поэтому сортировка недоступна.",

  actions: {
    stop: "Стоп",
    connect: (libraryLabel: string) => `Подключить ${libraryLabel}`,
    loadPlaylists: "Загрузить плейлисты",
    reloadPlaylists: "Обновить плейлисты",
    reloadGenres: "Обновить жанры",
    settings: "Настройки",
    mainPage: "Главная",
    howItWorks: "Как это работает",
    disconnect: "Отключить",
    scan: "Сортировать",
    compare: "Сравнить",
    move: "Переместить",
    resumePlan: "Продолжить сортировку",
    resumeCompare: "Продолжить сравнение",
    resumeMove: "Продолжить перемещение",
    skipArtist: "Пропустить",
    discardCompare: "Сбросить сравнение",
    discardMove: "Сбросить перемещение",
    continue: "Продолжить",
    save: "Сохранить",
    exportMemory: "Экспорт памяти",
    importMemory: "Импорт памяти",
    add: "Добавить",
    addTag: "Добавить",
    remove: "Удалить",
    saveChoice: "Сохранить выбор",
    askAgain: "Выбрать жанры",
    saveChoiceForTracks: (count: number) => `Сохранить для всех ${count} ${plural(count, "трека", "треков", "треков")}`,
    discard: "Сбросить",
    discardPlan: "Сбросить сортировку",
    leaveWithoutSaving: "Выйти без сохранения прогресса?",
    leaveSettingsWithoutSaving: "Выйти из настроек без сохранения изменений?",
    stay: "Остаться",
    leave: "Выйти",
    retry: "Повторить",
    backToPlaylists: "К плейлистам",
    choiceCount: (label: string, count: number) => `${label} ${count}`,
  },

  locales: {
    en: "English",
    ru: "Русский",
  },

  account: {
    line: (libraryLabel: string, userLabel: string) => `${libraryLabel}: ${userLabel}`,
    unknown: "—",
  },

  status: {
    stopped: "Остановлено.",
    checkingQuota: "Проверяем лимит запросов библиотеки.",
    updating: "Приложение обновляется. Подождите.",
    quotaReturnsAt: (when: string) =>
      `Библиотека исчерпала лимит запросов этого приложения. Вернитесь ${when}. При открытии приложение проверит один раз, и плейлисты загрузятся, как только запросы снова заработают.`,
    quotaReturnsAfter: (when: string) =>
      `Библиотека исчерпала лимит запросов этого приложения и не сказала, когда он сбросится. Обычно это занимает до суток, поэтому вернитесь после ${when}. При открытии приложение проверит один раз, и плейлисты загрузятся, как только запросы снова заработают.`,
    loadingPlaylists: "Загружаем плейлисты.",
    readingSource: "Читаем исходный плейлист.",
    checkingPlaylists: "Проверяем плейлисты.",
    savingPlan: "Сохраняем сортировку.",
    retryingFailedAdds: "Пробуем снова добавить неудачные треки.",
    genresSaved: (count: number) => `Сохранили жанры для ${count} ${plural(count, "артиста", "артистов", "артистов")}.`,
    genresLookupFailed: (count: number) =>
      `Не удалось загрузить жанры для ${count} ${plural(count, "артиста", "артистов", "артистов")}. Обновите жанры, чтобы попробовать снова.`,
  },

  progress: {
    loadingYourPlaylists: "Загружаем ваши плейлисты.",
    readingPlaylists: (index: number, total: number, name: string) =>
      `Читаем плейлисты, ${index} из ${total}: ${name}.`,
    checkingSavedTags: "Проверяем сохранённые жанры.",
    lookingUpGenres: (index: number, total: number, name: string) =>
      `Ищем жанры, ${index} из ${total}: ${name}.`,
    buildingPlan: "Собираем сортировку.",
    creatingPlaylists: (index: number, total: number, name: string) =>
      `Создаём плейлисты, ${index} из ${total}: ${name}.`,
    addingTracks: (index: number, total: number) => `Добавляем треки, ${index} из ${total}.`,
    movingArtist: (index: number, total: number, name: string) => `Переносим артистов, ${index} из ${total}: ${name}.`,
    checkingPlaylists: (index: number, total: number, name: string) =>
      `Проверяем плейлисты, ${index} из ${total}: ${name}.`,
    retryingFailedAdds: (index: number, total: number) => `Пробуем снова добавить неудачные треки, ${index} из ${total}.`,
    libraryAskedToWait: (seconds: number) => `Библиотека попросила приложение подождать ${seconds} ${plural(seconds, "секунду", "секунды", "секунд")}.`,
  },

  errors: {
    playlistsNotLoaded: "Не удалось загрузить плейлисты.",
    signInNotFinished: "Вход не завершился.",
    scanStopped: "Сортировка остановилась.",
    updateStopped: "Обновление остановилось.",
    retryStopped: "Повтор остановился.",
    noPlanToUpdate: "Нет сортировки для обновления.",
    noPlanToConfirm: "Нет сортировки для подтверждения.",
    noCompareToUpdate: "Нет сравнения для обновления.",
    noMoveToUpdate: "Нет перемещения для обновления.",
    nothingToRetry: "Нечего повторять.",
    trackNotInPlan: "Этого трека больше нет в этой сортировке.",
    createFailed: "Не удалось создать плейлист",
    addFailed: "Не удалось добавить треки",
    removeFailed: "Не удалось удалить треки",
    notMemoryFile: "Это не файл памяти Genre Box.",
  },

  library: {
    requestFailed: (status: number) => `Запрос к библиотеке не удался (${status}).`,
    clientIdNeeded: "Сохраните ID клиента библиотеки и подключитесь снова.",
    createFailed: (status: number) => `Не удалось создать плейлист (${status}).`,
    addFailed: (status: number) => `Не удалось добавить треки (${status}).`,
    removeFailed: (status: number) => `Не удалось удалить треки (${status}).`,
    signInNotMatched: "Вход не удалось подтвердить. Подключитесь снова.",
    signInNotFinished: "Вход не завершился. Подключитесь снова.",
    openIn: (name: string) => `Открыть ${name}`,
    quotaExceeded:
      "Это приложение исчерпало лимит запросов библиотеки. Подождать несколько секунд не поможет: сброс может занять часы. Попробуйте позже.",
    savedCopyIncomplete:
      "Сохранённая копия плейлистов неполная, поэтому эту работу нельзя закончить, пока не сбросится лимит запросов библиотеки.",
    tagPlace: "описании",
    savedTracks: "Любимые треки",
    newPlaylistDescription: (tags: string[]) => `Треки для этих жанров: ${tags.length > 0 ? tags.join(" ") : "нет."}`,
    setup: {
      clientIdLabel: "ID клиента библиотеки",
      clientIdHint: "ID приложения, которое выполняет вход.",
      redirectAddressLabel: "Адрес возврата",
    },
  },

  genres: {
    unreachable: "Не удалось связаться с источником жанров.",
    answered: (name: string, detail: string | number) => `${name} ответил: ${detail}.`,
    combined: (names: string[]) => names.join(" + "),
    fallback: (names: string[]) => names.join(", или "),
    discogs: {
      credit: (name: string) => `Данные предоставлены ${name}`,
      refused: (name: string) => `${name} отклонил учётные данные.`,
      caption: "Включено по умолчанию с ключом этого приложения. Если сохранить личный токен, используется он.",
      tokenLabel: (name: string) => `Личный токен доступа ${name}`,
      tokenLabelOptional: (name: string) => `Личный токен доступа ${name} (необязательно)`,
      tokenLink: "Бесплатный токен можно получить на",
    },
    mock: {
      label: "Тестовые жанры",
      caption: "Эта сборка использует вымышленные жанры с короткой паузой.",
    },
  },

  mock: {
    label: "Тестовая библиотека",
    user: "Тестовый слушатель",
    caption: "Эта сборка использует вымышленные плейлисты и паузы, поэтому всё приложение можно проверить без настоящей библиотеки.",
  },

  connect: {
    headline: "Сортируйте плейлист по жанру",
    body: "Подключите музыкальную библиотеку, и каждый трек будет скопирован в плейлисты, которые совпадают с его жанром. Исходный плейлист не меняется.",
    actionsLabel: "Действия входа",
  },

  setup: {
    title: "Настройка входа",
    /** Shown first. `libraryName` is the library the user is about to connect. */
    why: (libraryName: string) =>
      `${libraryName} откроет ваши плейлисты только после входа через небольшое приложение, которое принадлежит вам. Общего ключа внутри Genre Box нет, поэтому эта разовая настройка остаётся у вас.`,
    whyTitle: "Зачем это нужно",
    dashboardTitle: "Откройте страницу разработчика",
    /** `libraryName` is the library whose developer page the Open button opens. */
    dashboardBody: (libraryName: string) =>
      `Нажмите «Открыть» и войдите на странице разработчика ${libraryName} тем же аккаунтом, которым пользуетесь в библиотеке.`,
    appTitle: "Создайте приложение",
    appBody:
      "Создайте приложение, включите API библиотеки и вставьте этот адрес возврата точно так, как он показан. После входа библиотека вернёт вас сюда.",
    idTitle: "Вставьте ID клиента",
    /** Tells the user the bottom button connects as soon as the ID is in the field. */
    idBody:
      "Скопируйте ID клиента из этого приложения и вставьте его сюда. Секрет не нужен. Когда ID окажется в поле, нажмите «Подключить» внизу.",
    /** Opens the library developer page in a new tab. */
    open: "Открыть",
    opening: "Открываем страницу библиотеки.",
    actionsLabel: "Действия настройки",
  },

  wait: {
    welcome: "Виниловая пластинка крутится на проигрывателе",
    "sign-in": "Пластинка съезжает с проигрывателя, ждёт и возвращается обратно",
    "sort-prep": "Пластинки поднимаются из ящика, пока читаются плейлисты",
    "sort-save": "Пластинки покидают тот же ящик и раскладываются по ящикам плейлистов",
    "reload-playlists": "Пластинки опускаются в ящик, пока обновляются плейлисты",
    "reload-genres": "На пластинках появляются жанровые метки, пока ищутся жанры артистов",
    "compare-prep": "Обложки лежат вокруг стопок плейлистов, пока проверяются плейлисты",
    "compare-save": "Те же обложки ложатся на выбранные стопки плейлистов",
    "move-prep": "Разрозненные пластинки собираются в одну стопку, пока собираются артисты",
    "move-save": "Пластинки снимаются с верха стопки и складываются в отдельные стопки, пока артисты меняют плейлисты",
    "empty-crate": "Открытый пустой ящик для пластинок",
    update: "Каждая пластинка поднимается из ящика, и новая пластинка опускается в тот же слот",
  },

  playlists: {
    sourceLabel: "Исходный плейлист",
    sourceHint: "Выберите плейлист для сортировки. Он только читается и не меняется.",
    searchLabel: "Поиск плейлистов",
    searchHint: "Введите часть названия плейлиста.",
    count: (shown: number, total: number) => (shown === total ? `${total} ${plural(total, "плейлист", "плейлиста", "плейлистов")}` : `${shown} из ${total} ${plural(total, "плейлиста", "плейлистов", "плейлистов")}`),
    tracks: (count: number) => `${count} ${plural(count, "трек", "трека", "треков")}`,
    noMatches: "Нет плейлистов по этому запросу.",
    empty: "Плейлисты ещё не загружены.",
    showAsGrid: "Показать сеткой",
    showAsList: "Показать списком",
    actionsLabel: "Действия с плейлистами",
    pagesLabel: "Страницы плейлистов",
    previousPage: "Назад",
    nextPage: "Далее",
    page: (page: number, pages: number) => `${page} из ${pages}`,
  },

  howItWorks: {
    title: "Как это работает",
    steps: (tagPlace: string) => [
      `Поставьте хештеги вроде #post_punk в ${tagPlace} плейлиста. Можно указать несколько. Если для жанра ещё нет плейлиста, он создаётся.`,
      "Выберите исходный плейлист. Он только читается.",
      "Проверьте сортировку. Каждый трек следует за основным артистом: первым указанным артистом или единственным. Верхняя подсказка сначала выбрана. Выберите все подходящие жанры и сохраните. Трек копируется в каждый плейлист, где есть любой из этих жанров.",
      "Жанры, исключённые в Данных, не попадают в подсказки, сохранённый выбор и плейлисты, куда идут треки.",
      "Подтвердите один раз. Это устройство запоминает ваш выбор. Перенести его на другое устройство можно в Настройках.",
    ],
  },

  compareHowItWorks: {
    title: "Как это работает",
    steps: [
      "Сравнение проверяет плейлисты с жанрами, которые можно изменять. Плейлисты без жанров и плейлисты с жанром, исключённым в Данных, пропускаются.",
      "Основной артист — первый указанный артист или единственный. Основной артист, который встречается больше чем в одном таком плейлисте, показывается, чтобы его можно было оставить в одном плейлисте.",
      "Выберите плейлист, который нужно оставить, или пропустите артиста. Пока вы не подтвердите, ничего не записывается.",
      "Подтвердите один раз. Каждый выбранный артист остаётся в выбранном плейлисте и удаляется из остальных.",
    ],
  },

  moveHowItWorks: {
    title: "Как это работает",
    steps: [
      "Выберите «Все плейлисты», чтобы собрать артистов из плейлистов с жанрами, которые можно изменять, или «Исходный плейлист», чтобы взять артистов из одного выбранного плейлиста.",
      "Показывается каждый основной артист из этого источника, даже если он уже только в одном. На карточке видно, в каких плейлистах он есть и какие жанры у каждого плейлиста.",
      "Выберите плейлист, куда его переместить, в том числе плейлист с жанрами, где артиста ещё нет, или создайте новый. Артиста можно пропустить. Пока вы не подтвердите, ничего не записывается.",
      "Подтвердите один раз. Треки артиста попадут в выбранный плейлист и уйдут из остальных плейлистов, откуда они взяты, в том числе из исходного без жанров. Это устройство запомнит жанры этого плейлиста для артиста.",
    ],
  },

  settings: {
    title: "Настройки",
    detail: (label: string, value: string) => `${label}: ${value}`,
    optionalSource:
      "Необязательно. Если заполнить, этот источник тоже используется, и его жанры объединяются с остальными. Оставьте пустым, чтобы пропустить.",
    phoneHint:
      "На телефоне нажмите «Поделиться», затем «На экран Домой». Вход открывается в браузере и возвращается на адрес возврата.",
    account: "Аккаунт",
    api: "API",
    loading: "Загрузка",
    lightLoads: "Использовать облегчённую загрузку",
    lightLoadsOn: "Включено. Приложение повторно использует плейлисты, треки и жанры, уже сохранённые на этом устройстве, и спрашивает библиотеку только при обновлении или если чего-то не хватает.",
    lightLoadsOff: "Выключено. Приложение снова запрашивает у библиотеки плейлисты и треки, как раньше.",
    clearData: "Очистить все данные",
    confirmClear: "Очистить все сохранённые плейлисты, жанры и незавершённую работу на этом устройстве? Вход сохранится.",
    keepData: "Оставить данные",
    dataCleared: "Сохранённые данные очищены.",
    memory: "Память",
    memoryHint: "Файл хранит ваши ключи, жанры и незавершённую сортировку, сравнение или перемещение.",
    locale: "Язык",
    theme: "Тема",
    themePlain: "Обычная",
    themeGlass: "Стекло",
    themeHint: "Тема меняет вид всего приложения: панели, элементы управления и иконки.",
    appearance: "Оформление",
    schemeLight: "Светлая",
    schemeDark: "Тёмная",
    signedOut: "Вход не выполнен.",
    actionsLabel: "Действия настроек",
    discogsTokenHint: "Необязательно. Сохранённый личный токен используется вместо встроенного ключа.",
    discogsTokenRequiredHint: (name: string) => `Сохраните личный токен, чтобы ${name} мог искать жанры.`,
    changeKey: "Изменить",
    saved: "Сохранено.",
    confirmReplace: "Заменить сохранённую работу на этом устройстве? Сюда входят ключи, жанры и всё, что ещё в процессе.",
    memoryReplaced: "Сохранённая работа заменена.",
    about: "О приложении",
    version: "Версия",
  },

  plan: {
    nothingToWrite: "Эти треки уже на месте.",
    lookupFailed: (count: number) =>
      `Не удалось загрузить жанры для ${count} ${plural(count, "артиста", "артистов", "артистов")}, потому что источник жанров был занят. У этих треков нет подсказок. Сортируйте снова или добавьте жанры сами.`,
    emptyFilter: "В этом списке ничего нет.",
    createsTitle: "Плейлисты для создания",
    renameLabel: (tags: string[]) => `Название плейлиста для ${tags.join(" ")}`,
    renameHint: "Название нового плейлиста.",
    addTagLabel: "Название жанра",
    addTagHint: "Используйте хештег, например #post_punk.",
    tagsLabel: "Жанры",
    scope: {
      label: "Сохранённый выбор применяется к",
      artist: "Всем трекам того же артиста",
      track: "Только этому треку",
      hintArtist:
        "Жанры, которые вы сохраняете для трека, также применяются ко всем трекам этой сортировки того же основного артиста. Они остаются в этой сортировке.",
      hintTrack:
        "Жанры, которые вы сохраняете для трека, остаются на этом треке. Остальные треки того же основного артиста всё ещё требуют выбора.",
    },
    filtersLabel: "Списки сортировки",
    filters: {
      ask: "Спросить",
      ready: "Готово",
      skipped: "Пропущено",
      creates: "Создать",
    },
    pagesLabel: "Страницы плана",
    previousPage: "Назад",
    nextPage: "Далее",
    page: (page: number, pages: number) => `${page} из ${pages}`,
    actionsLabel: "Действия плана",
    update: (count: number) => `Обновить ${count} ${plural(count, "плейлист", "плейлиста", "плейлистов")}`,
    skippedRow: "Пропущено",
    skippedExcluded: "Этот трек остаётся на месте, потому что он уже есть в плейлисте с исключённым жанром.",
    removePlaylist: (name: string) => `Удалить ${name}`,
    addTagPlaceholder: "#post_punk",
    destinationExisting: (name: string, alreadyPresent: boolean) =>
      alreadyPresent ? `${name} · Уже там` : name,
    destinationCreate: (name: string) => `${name} · Создать`,
  },

  result: {
    title: "Результат",
    created: "Создано",
    added: "Добавлено",
    alreadyPresent: "Уже там",
    failed: "Ошибка",
    removed: "Удалено",
    stepsFinished: (done: number, total: number) => `Готово ${done} из ${total} шагов.`,
    unanswered: "Библиотека не ответила на этот шаг.",
  },

  tools: {
    label: "Инструменты",
    sort: "Сортировка",
    compare: "Сравнение",
    move: "Перемещение",
    data: "Данные",
  },

  excluded: {
    title: "Исключённые жанры",
    hint: "Эти хештеги не участвуют в сортировке, сравнении и перемещении. Любой плейлист с одним из них пропускается.",
    empty: "Нет исключённых жанров.",
    removeTag: (tag: string) => `Удалить ${tag}`,
  },

  data: {
    title: "Сохранённые жанры",
    hint: "Ищите артистов и жанры, сохранённые на этом устройстве.",
    searchLabel: "Поиск сохранённых жанров",
    searchHint: "Введите часть имени артиста или жанра.",
    empty: "Сохранённых артистов пока нет.",
    noMatches: "Нет артистов по этому запросу.",
    saved: "Сохранённые жанры",
    playlist: "Жанры плейлистов",
    source: "Жанры",
    none: "Нет",
    removeTag: (tag: string) => `Удалить ${tag}`,
    removeArtist: (name: string) => `Удалить ${name}`,
    addArtist: "Добавить артиста",
    artistsDivider: "Артисты",
    count: (shown: number, total: number) =>
      shown === total
        ? `${total} ${plural(total, "артист", "артиста", "артистов")}`
        : `${shown} из ${total} ${plural(total, "артиста", "артистов", "артистов")}`,
    showAsGrid: "Показать сеткой",
    showAsList: "Показать списком",
    artistNameLabel: "Имя артиста",
    artistNameHint: "Введите имя артиста.",
    artistExists: "Артист с таким именем уже сохранён.",
    pagesLabel: "Страницы артистов",
    previousPage: "Назад",
    nextPage: "Далее",
    page: (page: number, pages: number) => `${page} из ${pages}`,
  },

  compare: {
    title: "Сравнение плейлистов",
    hint: "Сравниваются только плейлисты с жанрами. Плейлисты без жанров и плейлисты с жанром, исключённым в Данных, пропускаются. Каждый артист должен быть в одном плейлисте.",
    nothingToMove: "Каждый артист уже в одном плейлисте.",
    inPlaylists: (count: number) => `В ${count} ${plural(count, "плейлисте", "плейлистах", "плейлистах")}`,
    additionalChoices: "Другие варианты",
    newPlaylist: "Новый плейлист",
    playlistNameLabel: "Название плейлиста",
    playlistNameFor: (name: string) => `Название плейлиста для ${name}`,
    playlistNameHint: "Название нового плейлиста.",
    playlistExists: "Плейлист с таким названием уже есть.",
    removePlaylist: (name: string) => `Удалить ${name}`,
    sidesLabel: (name: string) => `Плейлист для ${name}`,
    skipped: "Пропущено. Этот артист не будет изменён.",
    pagesLabel: "Страницы сравнения",
    previousPage: "Назад",
    nextPage: "Далее",
    page: (page: number, pages: number) => `${page} из ${pages}`,
    trackPagesLabel: (playlistName: string) => `Треки в ${playlistName}`,
    tracks: (count: number) => `${count} ${plural(count, "трек", "трека", "треков")}`,
    heldTracks: "Эти треки остаются на месте, потому что они уже есть в плейлисте с исключённым жанром.",
    actionsLabel: "Действия сравнения",
    update: (count: number) => `Обновить ${count} ${plural(count, "артиста", "артистов", "артистов")}`,
  },

  move: {
    title: "Переместить артиста",
    hint: "Перемещение собирает каждого основного артиста из плейлистов с жанрами, которые можно изменять, или из одного исходного плейлиста, который вы выберете. Вы выбираете, куда должен попасть каждый артист.",
    sourceHint: "Выберите плейлист, из которого перемещать артистов. После подтверждения их треки уйдут из этого плейлиста.",
    scope: {
      label: "Артисты берутся из",
      all: "Всех плейлистов",
      source: "Исходного плейлиста",
    },
    nothingToMove: "Основных артистов не нашлось.",
    inPlaylists: (count: number) => `В ${count} ${plural(count, "плейлисте", "плейлистах", "плейлистах")}`,
    destinations: "Переместить в",
    choosePlaylist: "Выберите плейлист",
    notInPlaylist: "В этом плейлисте артиста ещё нет",
    additionalChoices: "Другие варианты",
    newPlaylist: "Новый плейлист",
    playlistNameLabel: "Название плейлиста",
    playlistNameFor: (name: string) => `Название плейлиста для ${name}`,
    playlistNameHint: "Название нового плейлиста.",
    playlistExists: "Плейлист с таким названием уже есть.",
    removePlaylist: (name: string) => `Удалить ${name}`,
    sidesLabel: (name: string) => `Плейлист для ${name}`,
    skipped: "Пропущено. Этот артист не будет изменён.",
    pagesLabel: "Страницы перемещения",
    previousPage: "Назад",
    nextPage: "Далее",
    page: (page: number, pages: number) => `${page} из ${pages}`,
    trackPagesLabel: (playlistName: string) => `Треки в ${playlistName}`,
    tracks: (count: number) => `${count} ${plural(count, "трек", "трека", "треков")}`,
    heldTracks: "Эти треки остаются на месте, потому что они уже есть в плейлисте с исключённым жанром.",
    actionsLabel: "Действия перемещения",
    update: (count: number) => `Обновить ${count} ${plural(count, "артиста", "артистов", "артистов")}`,
  },
};
