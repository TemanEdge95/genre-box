/**
 * Every sentence the app shows to a person lives in this file.
 * To add a language, copy this file, translate the values, keep the keys and
 * function signatures, and add the file to the catalogs in `./index.ts`.
 */
export const en = {
  appName: "Genre Box",
  storageUnavailable: "This browser cannot remember tags, so scanning is unavailable.",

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
    scan: "Scan",
    compare: "Compare",
    resumePlan: "Resume plan",
    resumeCompare: "Resume compare",
    skipArtist: "Skip",
    discardCompare: "Discard compare",
    continue: "Continue",
    save: "Save",
    back: "Back",
    exportMemory: "Export memory",
    importMemory: "Import memory",
    addTag: "Add tag",
    saveChoice: "Save choice",
    saveChoiceForTracks: (count: number) => `Save for all ${count} tracks`,
    discardPlan: "Discard plan",
    leaveWithoutSaving: "Are you sure you want to leave without saving the progress?",
    stay: "Stay",
    leave: "Leave",
    retry: "Retry",
    backToPlaylists: "Back to playlists",
  },

  account: {
    line: (libraryLabel: string, userLabel: string) => `${libraryLabel}: ${userLabel}`,
  },

  status: {
    stopped: "Stopped.",
    checkingQuota: "Checking the library quota.",
    updating: "The app is updating. Please wait.",
    /** `when` is a local date and time, and the library named that moment. */
    quotaReturnsAt: (when: string) =>
      `The library's request quota is used up. Come back at ${when}. Opening the app checks once, and your playlists load as soon as the quota is back.`,
    /** `when` is a local date and time. The library hid the exact moment, so this is the latest we expect. */
    quotaReturnsAfter: (when: string) =>
      `The library's request quota is used up. It did not say the exact time. It usually takes up to a day, so come back after ${when}. Opening the app checks once, and your playlists load as soon as the quota is back.`,
    loadingPlaylists: "Loading playlists.",
    readingSource: "Reading the source playlist.",
    checkingPlaylists: "Checking playlists.",
    savingPlan: "Saving the plan.",
    retryingFailedAdds: "Retrying failed adds.",
    genresSaved: (count: number) => `Saved genres for ${count} ${count === 1 ? "artist" : "artists"}.`,
    genresLookupFailed: (count: number) =>
      `Genres could not be loaded for ${count} ${count === 1 ? "artist" : "artists"}. Reload genres to try them again.`,
  },

  progress: {
    loadingYourPlaylists: "Loading your playlists.",
    readingPlaylists: (index: number, total: number, name: string) =>
      `Reading playlists, ${index} of ${total}: ${name}.`,
    checkingSavedTags: "Checking stored genres.",
    lookingUpGenres: (index: number, total: number, name: string) =>
      `Looking up genres, ${index} of ${total}: ${name}.`,
    buildingPlan: "Building the plan.",
    creatingPlaylists: (index: number, total: number, name: string) =>
      `Creating playlists, ${index} of ${total}: ${name}.`,
    addingTracks: (index: number, total: number) => `Adding tracks, ${index} of ${total}.`,
    movingArtist: (index: number, total: number, name: string) => `Moving artists, ${index} of ${total}: ${name}.`,
    checkingPlaylists: (index: number, total: number, name: string) =>
      `Checking playlists, ${index} of ${total}: ${name}.`,
    retryingFailedAdds: (index: number, total: number) => `Retrying failed adds, ${index} of ${total}.`,
    libraryAskedToWait: (seconds: number) => `The library asked us to wait ${seconds} seconds.`,
  },

  errors: {
    playlistsNotLoaded: "The playlists could not be loaded.",
    signInNotFinished: "Sign-in did not finish.",
    scanStopped: "The scan stopped.",
    updateStopped: "The update stopped.",
    retryStopped: "The retry stopped.",
    noPlanToUpdate: "There is no plan to update.",
    noPlanToConfirm: "There is no plan to confirm.",
    noCompareToUpdate: "There is no compare to update.",
    nothingToRetry: "There is nothing to retry.",
    trackNotInPlan: "That track is no longer in the plan.",
    createFailed: "Create failed",
    addFailed: "Add failed",
    removeFailed: "Remove failed",
    notMemoryFile: "This file is not version 1 tag memory.",
  },

  library: {
    requestFailed: (status: number) => `Library request failed (${status})`,
    createFailed: (status: number) => `Create failed (${status})`,
    addFailed: (status: number) => `Add failed (${status})`,
    removeFailed: (status: number) => `Remove failed (${status})`,
    signInNotMatched: "Sign-in could not be matched. Connect again.",
    signInNotFinished: "The library did not finish signing in. Connect again.",
    /** The text of a link that opens something in the library, such as "Open Library Name". */
    openIn: (name: string) => `Open ${name}`,
    quotaExceeded:
      "The library says this app has used up its request quota. Waiting a few seconds will not help; it can take hours to reset. Try again later.",
    /** The part of a playlist where this library keeps tags, as a noun for the help text. */
    tagPlace: "description",
    /** The collection of tracks the person has saved, shown as a playlist. */
    savedTracks: "Liked Songs",
    /** Written into every playlist the app creates. The tags must stay as plain hashtags. */
    newPlaylistDescription: (tags: string[]) => `Music tracks of a specific genre(-s): ${tags.join(" ")}`,
    setup: {
      clientIdLabel: "Library client ID",
      clientIdHint: "The ID of the application that signs you in. The built-in one is already filled in.",
      redirectAddressLabel: "Redirect address",
    },
  },

  genres: {
    unreachable: "The genre source could not be reached.",
    answered: (name: string, detail: string | number) => `${name} answered ${detail}.`,
    discogs: {
      label: "Discogs",
      credit: "Data provided by Discogs",
      refused: "Discogs refused the credentials.",
      caption: "On by default with this app's own key. A personal token, if you save one, is used instead.",
      tokenLabel: "Discogs personal access token",
      tokenLabelOptional: "Discogs personal access token (optional)",
      tokenLink: "Get a free token at",
    },
    musicbrainz: {
      label: "MusicBrainz",
    },
    wikidata: {
      label: "Wikidata",
    },
    mock: {
      label: "Mock genres",
      caption: "This build answers with made-up genre tags after a short wait.",
    },
  },

  mock: {
    label: "Mock Library",
    user: "Mock Listener",
    caption: "This build uses made-up playlists, writes, and waits, so the whole app can be tried without the real library.",
  },

  connect: {
    headline: "Sort a playlist by genre",
    body: "Connect your music library and each track is copied into the playlists that match its genre. Your source playlist is never changed.",
    actionsLabel: "Sign-in actions",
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
    "empty-crate": "An open empty record crate",
    update: "Each sleeve lifts out of the crate and a new sleeve drops into the same slot",
  },

  playlists: {
    sourceLabel: "Source playlist",
    sourceHint: "Pick the playlist to sort. It is only read, never changed.",
    searchLabel: "Search playlists",
    searchHint: "Matches part of a name.",
    count: (shown: number, total: number) => (shown === total ? `${total} playlists` : `${shown} of ${total} playlists`),
    tracks: (count: number) => `${count} tracks`,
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
      `Put hashtags such as #post_punk in a playlist ${tagPlace}. Several hashtags are allowed. A playlist is created when a tag has none.`,
      "Choose a source playlist. It is only read.",
      "Review the plan. Each track follows its main artist: the first credited artist, or the only artist. The top suggestion starts checked. Pick every tag that fits, then save. A track is copied to each playlist that contains any of those tags.",
      "Tags on the Excluded tab are left out of suggestions, saved choices, and destination playlists.",
      "Confirm once. This device remembers the choices. Move them to another device from Settings.",
    ],
  },

  compareHowItWorks: {
    title: "How it works",
    steps: [
      "Compare looks through the tagged playlists you can edit. Untagged playlists, and playlists with a hashtag from the Excluded tab, are left out.",
      "The main artist is the first credited artist, or the only artist. A main artist who appears in more than one of those playlists is listed so you can keep one playlist.",
      "Pick the playlist to keep, or skip the artist. Nothing is written until you confirm.",
      "Confirm once. Each chosen artist stays in the playlist you picked and is removed from the others.",
    ],
  },

  settings: {
    title: "Settings",
    detail: (label: string, value: string) => `${label}: ${value}`,
    optionalSource:
      "Optional. Once filled in, this source is asked as well and its tags are merged with the others. Left empty, it is skipped.",
    phoneHint:
      "On iPhone, use Share, then Add to Home Screen. Sign-in opens in the browser and returns to the redirect address.",
    account: "Account",
    api: "API",
    memory: "Memory",
    memoryHint: "The file keeps the keys, playlist tags, genres, and any sort or compare still open.",
    locale: "Language",
    signedOut: "Not signed in.",
    actionsLabel: "Settings actions",
    discogsTokenHint: "Optional. A saved personal token is used instead of the built-in key.",
    discogsTokenRequiredHint: "Save a personal token so Discogs can look up genres.",
    changeKey: "Change",
    saved: "Saved.",
    confirmReplace: "Replace the saved work on this device? This includes keys, tags, genres, and the work in progress.",
    memoryReplaced: "Saved work replaced.",
    about: "About app",
    version: "Version",
  },

  plan: {
    nothingToWrite: "These tracks are already in place.",
    lookupFailed: (count: number) =>
      `Genres could not be loaded for ${count} ${count === 1 ? "artist" : "artists"} because the genre source was busy. Those tracks have no suggestions. Scan again to retry, or add tags by hand.`,
    emptyFilter: "Nothing in this list.",
    createsTitle: "Playlists to create",
    renameLabel: (tags: string[]) => `Playlist name for ${tags.join(" ")}`,
    renameHint: "The name of the playlist that will be created.",
    addTagLabel: "Add a tag",
    addTagHint: "A hashtag, such as #post_punk.",
    tagsLabel: "Genre tags",
    scope: {
      label: "A saved choice applies to",
      artist: "All tracks by the same artist",
      track: "This track only",
      hintArtist:
        "Tags saved for a track go to every track of this plan by the same main artist. They stay on this plan.",
      hintTrack:
        "Tags saved for a track go to that track alone. Other tracks by the same main artist keep asking.",
    },
    filtersLabel: "Plan lists",
    filters: {
      ask: "ask",
      ready: "ready",
      skipped: "skipped",
      creates: "creates",
    },
    pagesLabel: "Plan pages",
    previousPage: "Previous",
    nextPage: "Next",
    page: (page: number, pages: number) => `${page} of ${pages}`,
    actionsLabel: "Plan actions",
    update: (count: number) => `Update ${count} ${count === 1 ? "playlist" : "playlists"}`,
    skippedRow: "Skipped",
    addTagPlaceholder: "#post_punk",
    destinationExisting: (name: string, alreadyPresent: boolean) =>
      alreadyPresent ? `${name} · Already there` : name,
    destinationCreate: (name: string) => `${name} · Create`,
  },

  result: {
    title: "Result",
    created: "Created",
    added: "Added",
    alreadyPresent: "Already present",
    failed: "Failed",
    removed: "Removed",
  },

  tools: {
    label: "Tools",
    sort: "Sort",
    compare: "Compare",
    excluded: "Excluded",
    data: "Data",
  },

  excluded: {
    title: "Excluded tags",
    hint: "These hashtags are left out of sorting and comparing. A playlist that has one of them is skipped.",
    empty: "No tags excluded.",
    removeTag: (tag: string) => `Remove ${tag}`,
  },

  data: {
    title: "Saved tags",
    hint: "Search the artists and tags remembered on this device.",
    searchLabel: "Search saved tags",
    searchHint: "Matches part of an artist name or a tag.",
    empty: "No saved artists yet.",
    noMatches: "No artists match your search.",
    saved: "Saved tags",
    playlist: "Playlist tags",
    source: "Genre tags",
    none: "None",
    pagesLabel: "Artist pages",
    previousPage: "Previous",
    nextPage: "Next",
    page: (page: number, pages: number) => `${page} of ${pages}`,
  },

  compare: {
    title: "Compare playlists",
    hint: "Only tagged playlists are compared. Untagged playlists and playlists with a hashtag from the Excluded tab are left out. An artist should be in one playlist.",
    nothingToMove: "Every artist is already in one playlist.",
    inPlaylists: (count: number) => `In ${count} playlists`,
    keepHere: "Keep this playlist",
    sidesLabel: (name: string) => `Playlist for ${name}`,
    skipped: "Skipped. Nothing is written for this artist.",
    pagesLabel: "Compare pages",
    previousPage: "Previous",
    nextPage: "Next",
    page: (page: number, pages: number) => `${page} of ${pages}`,
    trackPagesLabel: (playlistName: string) => `Tracks in ${playlistName}`,
    tracks: (count: number) => `${count} ${count === 1 ? "track" : "tracks"}`,
    actionsLabel: "Compare actions",
    update: (count: number) => `Update ${count} ${count === 1 ? "artist" : "artists"}`,
  },
};

export type Messages = typeof en;
