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
  storageUnavailable: "Этот браузер не может запоминать теги, поэтому сканирование недоступно.",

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
    scan: "Сканировать",
    compare: "Сравнить",
    resumePlan: "Продолжить план",
    resumeCompare: "Продолжить сравнение",
    skipArtist: "Пропустить",
    discardCompare: "Сбросить сравнение",
    continue: "Продолжить",
    save: "Сохранить",
    back: "Назад",
    exportMemory: "Экспорт памяти",
    importMemory: "Импорт памяти",
    addTag: "Добавить тег",
    saveChoice: "Сохранить выбор",
    saveChoiceForTracks: (count: number) => `Сохранить для всех ${count} ${plural(count, "трека", "треков", "треков")}`,
    discardPlan: "Сбросить план",
    leaveWithoutSaving: "Выйти без сохранения прогресса?",
    stay: "Остаться",
    leave: "Выйти",
    retry: "Повторить",
    backToPlaylists: "К плейлистам",
  },

  account: {
    line: (libraryLabel: string, userLabel: string) => `${libraryLabel}: ${userLabel}`,
  },

  status: {
    stopped: "Остановлено.",
    checkingQuota: "Проверяем квоту библиотеки.",
    updating: "Приложение обновляется. Подождите.",
    quotaReturnsAt: (when: string) =>
      `Квота запросов библиотеки исчерпана. Вернитесь ${when}. При открытии приложение проверит ещё раз, и плейлисты загрузятся, как только квота вернётся.`,
    quotaReturnsAfter: (when: string) =>
      `Квота запросов библиотеки исчерпана. Точное время она не назвала. Обычно это занимает до суток, поэтому вернитесь после ${when}. При открытии приложение проверит ещё раз, и плейлисты загрузятся, как только квота вернётся.`,
    loadingPlaylists: "Загружаем плейлисты.",
    readingSource: "Читаем исходный плейлист.",
    checkingPlaylists: "Проверяем плейлисты.",
    savingPlan: "Сохраняем план.",
    retryingFailedAdds: "Повторяем неудачные добавления.",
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
    buildingPlan: "Собираем план.",
    creatingPlaylists: (index: number, total: number, name: string) =>
      `Создаём плейлисты, ${index} из ${total}: ${name}.`,
    addingTracks: (index: number, total: number) => `Добавляем треки, ${index} из ${total}.`,
    movingArtist: (index: number, total: number, name: string) => `Переносим артистов, ${index} из ${total}: ${name}.`,
    checkingPlaylists: (index: number, total: number, name: string) =>
      `Проверяем плейлисты, ${index} из ${total}: ${name}.`,
    retryingFailedAdds: (index: number, total: number) => `Повторяем неудачные добавления, ${index} из ${total}.`,
    libraryAskedToWait: (seconds: number) => `Библиотека попросила подождать ${seconds} ${plural(seconds, "секунду", "секунды", "секунд")}.`,
  },

  errors: {
    playlistsNotLoaded: "Не удалось загрузить плейлисты.",
    signInNotFinished: "Вход не завершился.",
    scanStopped: "Сканирование остановилось.",
    updateStopped: "Обновление остановилось.",
    retryStopped: "Повтор остановился.",
    noPlanToUpdate: "Нет плана для обновления.",
    noPlanToConfirm: "Нет плана для подтверждения.",
    noCompareToUpdate: "Нет сравнения для обновления.",
    nothingToRetry: "Нечего повторять.",
    trackNotInPlan: "Этого трека больше нет в плане.",
    createFailed: "Не удалось создать",
    addFailed: "Не удалось добавить",
    removeFailed: "Не удалось удалить",
    notMemoryFile: "Этот файл не является памятью тегов версии 1.",
  },

  library: {
    requestFailed: (status: number) => `Запрос к библиотеке не удался (${status})`,
    createFailed: (status: number) => `Не удалось создать (${status})`,
    addFailed: (status: number) => `Не удалось добавить (${status})`,
    removeFailed: (status: number) => `Не удалось удалить (${status})`,
    signInNotMatched: "Вход не удалось подтвердить. Подключитесь снова.",
    signInNotFinished: "Библиотека не завершила вход. Подключитесь снова.",
    openIn: (name: string) => `Открыть ${name}`,
    quotaExceeded:
      "Библиотека сообщила, что приложение исчерпало квоту запросов. Подождать несколько секунд не поможет: сброс может занять часы. Попробуйте позже.",
    tagPlace: "описании",
    savedTracks: "Любимые треки",
    newPlaylistDescription: (tags: string[]) => `Музыкальные треки определённого жанра(-ов): ${tags.join(" ")}`,
    setup: {
      clientIdLabel: "ID клиента библиотеки",
      clientIdHint: "ID приложения, которое выполняет вход. Встроенный уже заполнен.",
      redirectAddressLabel: "Адрес возврата",
    },
  },

  genres: {
    unreachable: "Не удалось связаться с источником жанров.",
    answered: (name: string, detail: string | number) => `${name} ответил ${detail}.`,
    discogs: {
      label: "Discogs",
      credit: "Данные предоставлены Discogs",
      refused: "Discogs отклонил учётные данные.",
      caption: "Включено по умолчанию с ключом этого приложения. Если сохранить личный токен, будет использоваться он.",
      tokenLabel: "Личный токен доступа Discogs",
      tokenLabelOptional: "Личный токен доступа Discogs (необязательно)",
      tokenLink: "Бесплатный токен можно получить на",
    },
    musicbrainz: {
      label: "MusicBrainz",
    },
    wikidata: {
      label: "Wikidata",
    },
    mock: {
      label: "Тестовые жанры",
      caption: "Эта сборка отвечает вымышленными жанровыми тегами после короткой паузы.",
    },
  },

  mock: {
    label: "Тестовая библиотека",
    user: "Тестовый слушатель",
    caption: "Эта сборка использует вымышленные плейлисты, записи и паузы, поэтому всё приложение можно проверить без настоящей библиотеки.",
  },

  connect: {
    headline: "Сортируйте плейлист по жанру",
    body: "Подключите музыкальную библиотеку, и каждый трек будет скопирован в плейлисты, которые совпадают с его жанром. Исходный плейлист не меняется.",
    actionsLabel: "Действия входа",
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
    "empty-crate": "Открытый пустой ящик для пластинок",
    update: "Каждая пластинка поднимается из ящика, и новая пластинка опускается в тот же слот",
  },

  playlists: {
    sourceLabel: "Исходный плейлист",
    sourceHint: "Выберите плейлист для сортировки. Он только читается и не меняется.",
    searchLabel: "Поиск плейлистов",
    searchHint: "Совпадает с частью названия.",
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
      `Поставьте хештеги вроде #post_punk в ${tagPlace} плейлиста. Можно указать несколько хештегов. Плейлист создаётся, если для тега его ещё нет.`,
      "Выберите исходный плейлист. Он только читается.",
      "Проверьте план. Каждый трек следует за основным артистом: первым указанным артистом или единственным артистом. Верхняя подсказка сначала отмечена. Выберите все подходящие теги и сохраните. Трек копируется в каждый плейлист, где есть любой из этих тегов.",
      "Теги на вкладке «Исключённые» не попадают в подсказки, сохранённый выбор и плейлисты назначения.",
      "Подтвердите один раз. Это устройство запоминает выбор. Перенести его на другое устройство можно в Настройках.",
    ],
  },

  compareHowItWorks: {
    title: "Как это работает",
    steps: [
      "Сравнение просматривает плейлисты с тегами, которые можно изменять. Плейлисты без тегов и плейлисты с хештегом из вкладки «Исключённые» пропускаются.",
      "Основной артист — первый указанный артист или единственный артист. Основной артист, который встречается больше чем в одном таком плейлисте, показывается, чтобы можно было оставить один плейлист.",
      "Выберите плейлист, который нужно оставить, или пропустите артиста. Пока вы не подтвердите, ничего не записывается.",
      "Подтвердите один раз. Каждый выбранный артист остаётся в выбранном плейлисте и удаляется из остальных.",
    ],
  },

  settings: {
    title: "Настройки",
    detail: (label: string, value: string) => `${label}: ${value}`,
    optionalSource:
      "Необязательно. Если заполнить, этот источник тоже будет опрошен, и его теги объединятся с остальными. Если оставить пустым, он пропускается.",
    phoneHint:
      "На iPhone нажмите «Поделиться», затем «На экран Домой». Вход открывается в браузере и возвращается на адрес возврата.",
    account: "Аккаунт",
    api: "API",
    memory: "Память",
    memoryHint: "Файл хранит ключи, теги плейлистов, жанры и незавершённую сортировку или сравнение.",
    locale: "Язык",
    signedOut: "Вход не выполнен.",
    actionsLabel: "Действия настроек",
    discogsTokenHint: "Необязательно. Сохранённый личный токен используется вместо встроенного ключа.",
    discogsTokenRequiredHint: "Сохраните личный токен, чтобы Discogs мог искать жанры.",
    changeKey: "Изменить",
    saved: "Сохранено.",
    confirmReplace: "Заменить сохранённую работу на этом устройстве? Сюда входят ключи, теги, жанры и незавершённая работа.",
    memoryReplaced: "Сохранённая работа заменена.",
    about: "О приложении",
    version: "Версия",
  },

  plan: {
    nothingToWrite: "Эти треки уже на месте.",
    lookupFailed: (count: number) =>
      `Не удалось загрузить жанры для ${count} ${plural(count, "артиста", "артистов", "артистов")}, потому что источник жанров был занят. У этих треков нет подсказок. Сканируйте снова или добавьте теги вручную.`,
    emptyFilter: "В этом списке ничего нет.",
    createsTitle: "Плейлисты для создания",
    renameLabel: (tags: string[]) => `Название плейлиста для ${tags.join(" ")}`,
    renameHint: "Название плейлиста, который будет создан.",
    addTagLabel: "Добавить тег",
    addTagHint: "Хештег, например #post_punk.",
    tagsLabel: "Жанровые теги",
    scope: {
      label: "Сохранённый выбор применяется к",
      artist: "Всем трекам того же артиста",
      track: "Только этому треку",
      hintArtist:
        "Теги, сохранённые для трека, применяются ко всем трекам этого плана того же основного артиста. Они остаются в этом плане.",
      hintTrack:
        "Теги, сохранённые для трека, применяются только к нему. Остальные треки того же основного артиста продолжают спрашивать.",
    },
    filtersLabel: "Списки плана",
    filters: {
      ask: "спросить",
      ready: "готово",
      skipped: "пропущено",
      creates: "создать",
    },
    pagesLabel: "Страницы плана",
    previousPage: "Назад",
    nextPage: "Далее",
    page: (page: number, pages: number) => `${page} из ${pages}`,
    actionsLabel: "Действия плана",
    update: (count: number) => `Обновить ${count} ${plural(count, "плейлист", "плейлиста", "плейлистов")}`,
    skippedRow: "Пропущено",
    addTagPlaceholder: "#post_punk",
    destinationExisting: (name: string, alreadyPresent: boolean) =>
      alreadyPresent ? `${name} · Уже там` : name,
    destinationCreate: (name: string) => `${name} · Создать`,
  },

  result: {
    title: "Результат",
    created: "Создано",
    added: "Добавлено",
    alreadyPresent: "Уже было",
    failed: "Ошибка",
    removed: "Удалено",
  },

  tools: {
    label: "Инструменты",
    sort: "Сортировка",
    compare: "Сравнение",
    excluded: "Исключённые",
    data: "Данные",
  },

  excluded: {
    title: "Исключённые теги",
    hint: "Эти хештеги не участвуют в сортировке и сравнении. Плейлист с любым из них пропускается.",
    empty: "Нет исключённых тегов.",
    removeTag: (tag: string) => `Удалить ${tag}`,
  },

  data: {
    title: "Сохранённые теги",
    hint: "Ищите артистов и теги, которые запомнены на этом устройстве.",
    searchLabel: "Поиск сохранённых тегов",
    searchHint: "Совпадает с частью имени артиста или тега.",
    empty: "Сохранённых артистов пока нет.",
    noMatches: "Нет артистов по этому запросу.",
    saved: "Сохранённые теги",
    playlist: "Теги плейлистов",
    source: "Жанровые теги",
    none: "Нет",
    pagesLabel: "Страницы артистов",
    previousPage: "Назад",
    nextPage: "Далее",
    page: (page: number, pages: number) => `${page} из ${pages}`,
  },

  compare: {
    title: "Сравнение плейлистов",
    hint: "Сравниваются только плейлисты с тегами. Плейлисты без тегов и плейлисты с хештегом из вкладки «Исключённые» пропускаются. Артист должен быть в одном плейлисте.",
    nothingToMove: "Каждый артист уже в одном плейлисте.",
    inPlaylists: (count: number) => `В ${count} ${plural(count, "плейлисте", "плейлистах", "плейлистах")}`,
    keepHere: "Оставить этот плейлист",
    sidesLabel: (name: string) => `Плейлист для ${name}`,
    skipped: "Пропущено. Для этого артиста ничего не записывается.",
    pagesLabel: "Страницы сравнения",
    previousPage: "Назад",
    nextPage: "Далее",
    page: (page: number, pages: number) => `${page} из ${pages}`,
    trackPagesLabel: (playlistName: string) => `Треки в ${playlistName}`,
    tracks: (count: number) => `${count} ${plural(count, "трек", "трека", "треков")}`,
    actionsLabel: "Действия сравнения",
    update: (count: number) => `Обновить ${count} ${plural(count, "артиста", "артистов", "артистов")}`,
  },
};
