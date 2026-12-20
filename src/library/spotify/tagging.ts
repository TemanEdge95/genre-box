import { parseDescriptionTags } from "../../tags/normalize";
import { text } from "../../text";
import type { PlaylistTagging } from "../types";

/** Tags live in the playlist description as plain hashtags. The title only carries the genre names. */
export const spotifyTagging: PlaylistTagging = {
  get tagPlace() {
    return text.library.tagPlace;
  },
  tagsOf: (playlist) => parseDescriptionTags(playlist.description),
  newPlaylist: ({ name, tags }) => ({
    name,
    description: text.library.newPlaylistDescription(tags),
    isPublic: false,
  }),
};
