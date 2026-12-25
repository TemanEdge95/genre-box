/**
 * Every sentence the app shows to a person lives in this file.
 * To add a language, copy this file, translate the values, keep the keys and
 * function signatures, and add the file to the catalogs in `./index.ts`.
 */
export const en = {
  appName: "Genre Box",
  storageUnavailable: "This browser cannot save your work, so sorting is unavailable.",

  actions: {
    stop: "Stop",
    connect: (libraryLabel: string) => `Connect ${libraryLabel}`,
    loadPlaylists: "Load playlists",
    reloadPlaylists: "Reload playlists",
    reloadGenres: "Reload genres",
    settings: "Settings",
    mainPage: "Main page",
    howItWorks: "How it works",
    disconnect: "Disconnect",
    scan: "Sort",
    compare: "Compare",
    move: "Move",
    resumePlan: "Resume sort",
    resumeCompare: "Resume compare",
    resumeMove: "Resume move",
    skipArtist: "Skip",
    discardCompare: "Discard compare",
    discardMove: "Discard move",
    continue: "Continue",
    save: "Save",
    exportMemory: "Export memory",
    importMemory: "Import memory",
    add: "Add",
    addTag: "Add",
    remove: "Remove",
    saveChoice: "Save choice",
    askAgain: "Choose genres",
    saveChoiceForTracks: (count: number) => `Save for all ${count} tracks`,
    discard: "Discard",
    discardPlan: "Discard sort",
    leaveWithoutSaving: "Leave without saving your progress?",
    leaveSettingsWithoutSaving: "Leave Settings without saving your changes?",
    stay: "Stay",
    leave: "Leave",
    retry: "Retry",
    backToPlaylists: "Back to playlists",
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
    stopped: "Stopped.",
    checkingQuota: "Checking the library request limit.",
    updating: "The app is updating. Please wait.",
    /** `when` is a local date and time, and the library named that moment. */
    quotaReturnsAt: (when: string) =>
      `The library has used up this app's request limit. Come back at ${when}. Opening the app checks once, and your playlists load as soon as requests work again.`,
    /** `when` is a local date and time. The library hid the exact moment, so this is the latest we expect. */
    quotaReturnsAfter: (when: string) =>
      `The library has used up this app's request limit and did not say when it resets. It usually takes up to a day, so come back after ${when}. Opening the app checks once, and your playlists load as soon as requests work again.`,
    loadingPlaylists: "Loading playlists.",
    readingSource: "Reading the source playlist.",
    checkingPlaylists: "Checking playlists.",
    savingPlan: "Saving your sort.",
    retryingFailedAdds: "Trying the failed tracks again.",
    genresSaved: (count: number) => `Saved genres for ${count} ${count === 1 ? "artist" : "artists"}.`,
    genresLookupFailed: (count: number) =>
      `Could not load genres for ${count} ${count === 1 ? "artist" : "artists"}. Reload genres to try again.`,
  },

  progress: {
    loadingYourPlaylists: "Loading your playlists.",
    readingPlaylists: (index: number, total: number, name: string) =>
      `Reading playlists, ${index} of ${total}: ${name}.`,
    checkingSavedTags: "Checking saved genres.",
    lookingUpGenres: (index: number, total: number, name: string) =>
      `Looking up genres, ${index} of ${total}: ${name}.`,
    buildingPlan: "Putting the sort together.",
    creatingPlaylists: (index: number, total: number, name: string) =>
      `Creating playlists, ${index} of ${total}: ${name}.`,
    addingTracks: (index: number, total: number) => `Adding tracks, ${index} of ${total}.`,
    movingArtist: (index: number, total: number, name: string) => `Moving artists, ${index} of ${total}: ${name}.`,
    checkingPlaylists: (index: number, total: number, name: string) =>
      `Checking playlists, ${index} of ${total}: ${name}.`,
    retryingFailedAdds: (index: number, total: number) => `Trying failed tracks again, ${index} of ${total}.`,
    libraryAskedToWait: (seconds: number) => `The library asked the app to wait ${seconds} seconds.`,
  },

  errors: {
    playlistsNotLoaded: "The playlists could not be loaded.",
    signInNotFinished: "Sign-in did not finish.",
    scanStopped: "Sorting stopped.",
    updateStopped: "The update stopped.",
    retryStopped: "The retry stopped.",
    noPlanToUpdate: "There is no sort to update.",
    noPlanToConfirm: "There is no sort to confirm.",
    noCompareToUpdate: "There is no compare to update.",
    noMoveToUpdate: "There is no move to update.",
    nothingToRetry: "There is nothing to retry.",
    trackNotInPlan: "That track is no longer in this sort.",
    createFailed: "Could not create the playlist",
    addFailed: "Could not add the tracks",
    removeFailed: "Could not remove the tracks",
    notMemoryFile: "This is not a Genre Box memory file.",
  },

  library: {
    requestFailed: (status: number) => `The library request failed (${status}).`,
    clientIdNeeded: "Save the library client ID, then connect again.",
    createFailed: (status: number) => `Could not create the playlist (${status}).`,
    addFailed: (status: number) => `Could not add the tracks (${status}).`,
    removeFailed: (status: number) => `Could not remove the tracks (${status}).`,
    signInNotMatched: "Sign-in could not be matched. Connect again.",
    signInNotFinished: "Sign-in did not finish. Connect again.",
    /** The text of a link that opens something in the library, such as "Open Library Name". */
    openIn: (name: string) => `Open ${name}`,
    quotaExceeded:
      "This app has used up the library request limit. Waiting a few seconds will not help; a reset can take hours. Try again later.",
    savedCopyIncomplete:
      "The saved copy of the playlists is incomplete, so this job cannot finish until the library request limit resets.",
    /** The part of a playlist where this library keeps genres, as a noun for the help text. */
    tagPlace: "description",
    /** The collection of tracks the person has saved, shown as a playlist. */
    savedTracks: "Liked Songs",
    /** Written into every playlist the app creates. The genres must stay as plain hashtags. */
    newPlaylistDescription: (tags: string[]) => `Tracks for these genres: ${tags.length > 0 ? tags.join(" ") : "none."}`,
    setup: {
      clientIdLabel: "Library client ID",
      clientIdHint: "The ID of the application that signs you in.",
      redirectAddressLabel: "Redirect address",
    },
  },

  genres: {
    unreachable: "Could not reach the genre source.",
    answered: (name: string, detail: string | number) => `${name} replied with ${detail}.`,
    combined: (names: string[]) => names.join(" + "),
    fallback: (names: string[]) => names.join(", or "),
    discogs: {
      credit: (name: string) => `Data provided by ${name}`,
      refused: (name: string) => `${name} refused the credentials.`,
      caption: "On by default with this app's key. If you save a personal token, that is used instead.",
      tokenLabel: (name: string) => `${name} personal access token`,
      tokenLabelOptional: (name: string) => `${name} personal access token (optional)`,
      tokenLink: "Get a free token at",
    },
    mock: {
      label: "Mock genres",
      caption: "This build uses made-up genres, with a short wait.",
    },
  },

  mock: {
    label: "Mock Library",
    user: "Mock Listener",
    caption: "This build uses made-up playlists and waits, so you can try the whole app without the real library.",
  },

  connect: {
    headline: "Sort a playlist by genre",
    body: "Connect your music library and each track is copied into the playlists that match its genre. Your source playlist is never changed.",
    actionsLabel: "Sign-in actions",
  },

  setup: {
    title: "Set up sign-in",
    /** Shown first. `libraryName` is the library the user is about to connect. */
    why: (libraryName: string) =>
      `${libraryName} needs a small application of your own before Genre Box can open your playlists. There is no shared key inside this app, so this one-time setup stays with you.`,
    whyTitle: "Why this is needed",
    dashboardTitle: "Open the developer page",
    /** `libraryName` is the library whose developer page the Open button opens. */
    dashboardBody: (libraryName: string) =>
      `Tap Open, then sign in on the ${libraryName} developer page with the same account you use in the library.`,
    appTitle: "Create an application",
    appBody:
      "Create an application, turn on the library API, and paste this redirect address exactly as it is shown. After you sign in, the library brings you back here.",
    idTitle: "Paste the client ID",
    /** Tells the user the bottom button connects as soon as the ID is in the field. */
    idBody:
      "Copy the client ID from that application and paste it here. You do not need the secret. When the ID is in the field, tap Connect at the bottom.",
    /** Opens the library developer page in a new tab. */
    open: "Open",
    opening: "Opening the library page.",
    actionsLabel: "Setup actions",
  },

  wait: {
    welcome: "A vinyl record turning on a turntable",
    "sign-in": "A record moves off the turntable, waits, then is put back",
    "sort-prep": "Records lift from a crate while playlists are read",
    "sort-save": "Records leave the same crate and file into playlist crates",
    "reload-playlists": "Records drop into a crate while playlists are reloaded",
    "reload-genres": "Genre marks appear on records while artist genres are looked up",
    "compare-prep": "Album tiles sit scattered around playlist stacks while playlists are checked",
    "compare-save": "The same album tiles settle onto the chosen playlist stacks",
    "move-prep": "Loose records gather into one stack while artists are collected",
    "move-save": "Records leave the top of the stack and form separate piles while artists change playlists",
    "empty-crate": "An open empty record crate",
    update: "Each sleeve lifts out of the crate and a new sleeve drops into the same slot",
  },

  playlists: {
    sourceLabel: "Source playlist",
    sourceHint: "Pick the playlist to sort. It is only read, never changed.",
    searchLabel: "Search playlists",
    searchHint: "Type part of a playlist name.",
    count: (shown: number, total: number) => (shown === total ? `${total} ${total === 1 ? "playlist" : "playlists"}` : `${shown} of ${total} playlists`),
    tracks: (count: number) => `${count} ${count === 1 ? "track" : "tracks"}`,
    noMatches: "No playlists match your search.",
    empty: "No playlists loaded yet.",
    showAsGrid: "Show as a grid",
    showAsList: "Show as a list",
    actionsLabel: "Playlist actions",
    pagesLabel: "Playlist pages",
    previousPage: "Previous",
    nextPage: "Next",
    page: (page: number, pages: number) => `${page} of ${pages}`,
  },

  howItWorks: {
    title: "How it works",
    steps: (tagPlace: string) => [
      `Put hashtags such as #post_punk in the playlist ${tagPlace}. You can use more than one. If a genre has no playlist yet, one is created.`,
      "Choose a source playlist. It is only read.",
      "Review the sort. Each track follows its main artist: the first credited artist, or the only one. The top suggestion starts selected. Pick every genre that fits, then save. The track is copied to every playlist that has any of those genres.",
      "Genres excluded in Data are left out of suggestions, saved choices, and the playlists tracks go to.",
      "Confirm once. This device remembers your choices. You can move them to another device from Settings.",
    ],
  },

  compareHowItWorks: {
    title: "How it works",
    steps: [
      "Compare checks the playlists with genres that you can edit. Playlists with no genres, and playlists that use a genre excluded in Data, are left out.",
      "The main artist is the first credited artist, or the only one. A main artist who appears in more than one of those playlists is listed so you can keep them in one playlist.",
      "Pick the playlist to keep, or skip the artist. Nothing is written until you confirm.",
      "Confirm once. Each chosen artist stays in the playlist you picked and is removed from the others.",
    ],
  },

  moveHowItWorks: {
    title: "How it works",
    steps: [
      "Choose All playlists to gather artists from the tagged playlists you can edit, or Source playlist to gather artists from one playlist you pick.",
      "Every main artist from that source is listed, even if they already sit in only one. The card shows which playlists they are in and the genres of each playlist.",
      "Pick the playlist to move them to, including a tagged playlist they are not in yet, or create a new one. You can also skip the artist. Nothing is written until you confirm.",
      "Confirm once. The artist's tracks go to the playlist you picked and leave the other playlists they came from, including an untagged source. This device then remembers the genres of that playlist for the artist.",
    ],
  },

  settings: {
    title: "Settings",
    detail: (label: string, value: string) => `${label}: ${value}`,
    optionalSource:
      "Optional. If you fill this in, this source is used too and its genres are combined with the others. Leave it empty to skip it.",
    phoneHint:
      "On your phone, tap Share, then Add to Home Screen. Sign-in opens in the browser and comes back to the redirect address.",
    account: "Account",
    api: "API",
    loading: "Loading",
    lightLoads: "Use light-weighted loads",
    lightLoadsOn: "On. The app reuses playlists, tracks, and genres already saved on this device, and asks the library only when you reload or something is missing.",
    lightLoadsOff: "Off. The app asks the library again for playlists and tracks, as before.",
    clearData: "Clear all data",
    confirmClear: "Clear all saved playlists, genres, and unfinished work on this device? You will stay signed in.",
    keepData: "Keep data",
    dataCleared: "Saved data cleared.",
    memory: "Memory",
    memoryHint: "The file keeps your keys, genres, and any sort, compare, or move you still have open.",
    locale: "Language",
    theme: "Theme",
    themePlain: "Plain",
    themeGlass: "Glass",
    themeHint: "Theme changes the look of the whole app, including panels, controls, and icons.",
    appearance: "Appearance",
    schemeLight: "Light",
    schemeDark: "Dark",
    signedOut: "Not signed in.",
    actionsLabel: "Settings actions",
    discogsTokenHint: "Optional. A saved personal token is used instead of the built-in key.",
    discogsTokenRequiredHint: (name: string) => `Save a personal token so ${name} can look up genres.`,
    changeKey: "Change",
    saved: "Saved.",
    confirmReplace: "Replace the saved work on this device? This includes keys, genres, and anything still in progress.",
    memoryReplaced: "Saved work replaced.",
    about: "About",
    version: "Version",
  },

  plan: {
    nothingToWrite: "These tracks are already in place.",
    lookupFailed: (count: number) =>
      `Could not load genres for ${count} ${count === 1 ? "artist" : "artists"} because the genre source was busy. Those tracks have no suggestions. Sort again to retry, or add genres yourself.`,
    emptyFilter: "Nothing in this list.",
    createsTitle: "Playlists to create",
    renameLabel: (tags: string[]) => `Playlist name for ${tags.join(" ")}`,
    renameHint: "Name for the new playlist.",
    addTagLabel: "Genre name",
    addTagHint: "Use a hashtag, such as #post_punk.",
    tagsLabel: "Genres",
    scope: {
      label: "A saved choice applies to",
      artist: "All tracks by the same artist",
      track: "This track only",
      hintArtist:
        "Genres you save for a track also go to every track in this sort by the same main artist. They stay on this sort.",
      hintTrack:
        "Genres you save for a track stay on that track. Other tracks by the same main artist still need a choice.",
    },
    filtersLabel: "Sort lists",
    filters: {
      ask: "Ask",
      ready: "Ready",
      skipped: "Skipped",
      creates: "Creates",
    },
    pagesLabel: "Plan pages",
    previousPage: "Previous",
    nextPage: "Next",
    page: (page: number, pages: number) => `${page} of ${pages}`,
    actionsLabel: "Plan actions",
    update: (count: number) => `Update ${count} ${count === 1 ? "playlist" : "playlists"}`,
    skippedRow: "Skipped",
    skippedExcluded: "This track stays where it is because it is already in a playlist with an excluded genre.",
    removePlaylist: (name: string) => `Remove ${name}`,
    addTagPlaceholder: "#post_punk",
    destinationExisting: (name: string, alreadyPresent: boolean) =>
      alreadyPresent ? `${name} · Already there` : name,
    destinationCreate: (name: string) => `${name} · Create`,
  },

  result: {
    title: "Result",
    created: "Created",
    added: "Added",
    alreadyPresent: "Already there",
    failed: "Failed",
    removed: "Removed",
    stepsFinished: (done: number, total: number) => `${done} of ${total} steps finished.`,
    unanswered: "The library did not answer this step.",
  },

  tools: {
    label: "Tools",
    sort: "Sort",
    compare: "Compare",
    move: "Move",
    data: "Data",
  },

  excluded: {
    title: "Excluded genres",
    hint: "These hashtags are left out of sorting, comparing, and moving. Any playlist that has one of them is skipped.",
    empty: "No genres excluded.",
    removeTag: (tag: string) => `Remove ${tag}`,
  },

  data: {
    title: "Saved genres",
    hint: "Search the artists and genres saved on this device.",
    searchLabel: "Search saved genres",
    searchHint: "Type part of an artist name or a genre.",
    empty: "No saved artists yet.",
    noMatches: "No artists match your search.",
    saved: "Saved genres",
    playlist: "Playlist genres",
    source: "Genres",
    none: "None",
    removeTag: (tag: string) => `Remove ${tag}`,
    removeArtist: (name: string) => `Remove ${name}`,
    addArtist: "Add artist",
    artistsDivider: "Artists",
    count: (shown: number, total: number) =>
      shown === total ? `${total} ${total === 1 ? "artist" : "artists"}` : `${shown} of ${total} artists`,
    showAsGrid: "Show as a grid",
    showAsList: "Show as a list",
    artistNameLabel: "Artist name",
    artistNameHint: "Type the artist's name.",
    artistExists: "An artist with this name is already saved.",
    pagesLabel: "Artist pages",
    previousPage: "Previous",
    nextPage: "Next",
    page: (page: number, pages: number) => `${page} of ${pages}`,
  },

  compare: {
    title: "Compare playlists",
    hint: "Only playlists with genres are compared. Playlists with no genres, and playlists that use a genre excluded in Data, are left out. Each artist should be in one playlist.",
    nothingToMove: "Every artist is already in one playlist.",
    inPlaylists: (count: number) => `In ${count} playlists`,
    additionalChoices: "Other choices",
    newPlaylist: "New playlist",
    playlistNameLabel: "Playlist name",
    playlistNameFor: (name: string) => `Playlist name for ${name}`,
    playlistNameHint: "Name for the new playlist.",
    playlistExists: "A playlist with this name already exists.",
    removePlaylist: (name: string) => `Remove ${name}`,
    sidesLabel: (name: string) => `Playlist for ${name}`,
    skipped: "Skipped. This artist will not be changed.",
    pagesLabel: "Compare pages",
    previousPage: "Previous",
    nextPage: "Next",
    page: (page: number, pages: number) => `${page} of ${pages}`,
    trackPagesLabel: (playlistName: string) => `Tracks in ${playlistName}`,
    tracks: (count: number) => `${count} ${count === 1 ? "track" : "tracks"}`,
    heldTracks: "These tracks stay where they are because they are already in a playlist with an excluded genre.",
    actionsLabel: "Compare actions",
    update: (count: number) => `Update ${count} ${count === 1 ? "artist" : "artists"}`,
  },

  move: {
    title: "Move an artist",
    hint: "Move gathers every main artist from the tagged playlists you can edit, or from one source playlist you pick. You choose where each artist should go.",
    sourceHint: "Pick the playlist to move artists from. After you confirm, their tracks leave this playlist.",
    scope: {
      label: "Artists come from",
      all: "All playlists",
      source: "Source playlist",
    },
    nothingToMove: "No main artists were found.",
    inPlaylists: (count: number) => `In ${count} ${count === 1 ? "playlist" : "playlists"}`,
    destinations: "Move to",
    choosePlaylist: "Choose a playlist",
    notInPlaylist: "Not in this playlist yet",
    additionalChoices: "Other choices",
    newPlaylist: "New playlist",
    playlistNameLabel: "Playlist name",
    playlistNameFor: (name: string) => `Playlist name for ${name}`,
    playlistNameHint: "Name for the new playlist.",
    playlistExists: "A playlist with this name already exists.",
    removePlaylist: (name: string) => `Remove ${name}`,
    sidesLabel: (name: string) => `Playlist for ${name}`,
    skipped: "Skipped. This artist will not be changed.",
    pagesLabel: "Move pages",
    previousPage: "Previous",
    nextPage: "Next",
    page: (page: number, pages: number) => `${page} of ${pages}`,
    trackPagesLabel: (playlistName: string) => `Tracks in ${playlistName}`,
    tracks: (count: number) => `${count} ${count === 1 ? "track" : "tracks"}`,
    heldTracks: "These tracks stay where they are because they are already in a playlist with an excluded genre.",
    actionsLabel: "Move actions",
    update: (count: number) => `Update ${count} ${count === 1 ? "artist" : "artists"}`,
  },
};

export type Messages = typeof en;
