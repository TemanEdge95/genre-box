import type { PlaylistTagging } from "../../src/library/types";
import { parseDescriptionTags } from "../../src/tags/normalize";

/** A neutral stand-in for a library's tag storage, so generic code is tested without any real service. */
export const testTagging: PlaylistTagging = {
  tagPlace: "notes",
  tagsOf: (playlist) => parseDescriptionTags(playlist.description),
  newPlaylist: ({ name, tags }) => ({ name, description: `tags: ${tags.join(" ")}`, isPublic: false }),
};
