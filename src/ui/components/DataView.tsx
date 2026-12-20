import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { AppController } from "../../app/controller";
import type { MemoryFile } from "../../memory/types";
import { searchSavedArtists } from "../../memory/search";
import { text } from "../../text";
import { EmptyList } from "./EmptyList";
import { TagChip } from "./TagChip";

/** How many artist cards are drawn at once. The rest stay off the page until asked for. */
export const DATA_PAGE_SIZE = 8;

function TagLine(props: { label: string; tags: readonly string[] }) {
  return (
    <Box className="data-tags">
      <Typography variant="body2" color="text.secondary">{props.label}</Typography>
      {props.tags.length === 0 ? (
        <Typography variant="body2" color="text.secondary">{text.data.none}</Typography>
      ) : (
        <Box className="chips">
          {props.tags.map((tag) => (
            <TagChip key={tag} tag={tag} readOnly />
          ))}
        </Box>
      )}
    </Box>
  );
}

export function DataView(props: { controller: AppController }) {
  const tagGroups = [
    { key: "playlist", label: text.data.playlist, tags: (artist: { playlistTags: string[] }) => artist.playlistTags },
    { key: "source", label: text.data.source, tags: (artist: { sourceTags: string[] }) => artist.sourceTags },
  ] as const;
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [file, setFile] = useState<MemoryFile | null>(null);

  useEffect(() => {
    let cancelled = false;
    void props.controller.exportMemory().then((next) => {
      if (!cancelled) setFile(next);
    });
    return () => {
      cancelled = true;
    };
  }, [props.controller]);

  const artists = file ? searchSavedArtists(file, "") : [];
  const shown = file ? searchSavedArtists(file, query) : [];
  const pageCount = Math.max(1, Math.ceil(shown.length / DATA_PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const visible = shown.slice(safePage * DATA_PAGE_SIZE, (safePage + 1) * DATA_PAGE_SIZE);
  const emptyMessage = !file ? null : artists.length === 0 ? text.data.empty : shown.length === 0 ? text.data.noMatches : null;

  return (
    <>
    <Card>
      <CardContent>
    <Box className="data-screen">
      <div className="copy-block">
        <Typography variant="h5" component="h2">{text.data.title}</Typography>
        <Typography variant="body2" color="text.secondary">{text.data.hint}</Typography>
      </div>
      <TextField
        label={text.data.searchLabel}
        type="search"
        value={query}
        helperText={text.data.searchHint}
        fullWidth
        onChange={(event) => {
          setQuery(event.target.value);
          setPage(0);
        }}
      />
      {visible.length > 0 ? (
        <Box className="track-list">
          {visible.map((artist) => (
            <Card key={artist.artistId} className="track-card" variant="outlined">
              <CardContent>
                <Typography variant="h6" component="h3">{artist.artistName}</Typography>
                {tagGroups.map((group, index) => (
                  <Box key={group.key} className="data-group">
                    {index > 0 ? <hr className="card-divider" /> : null}
                    <TagLine label={group.label} tags={group.tags(artist)} />
                  </Box>
                ))}
              </CardContent>
            </Card>
          ))}
        </Box>
      ) : null}
      {pageCount > 1 ? (
        <nav className="pager" aria-label={text.data.pagesLabel}>
          <Button variant="outlined" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>
            {text.data.previousPage}
          </Button>
          <Typography variant="body2" color="text.secondary">{text.data.page(safePage + 1, pageCount)}</Typography>
          <Button variant="outlined" disabled={safePage >= pageCount - 1} onClick={() => setPage(safePage + 1)}>
            {text.data.nextPage}
          </Button>
        </nav>
      ) : null}
    </Box>
      </CardContent>
    </Card>
    {emptyMessage ? <EmptyList message={emptyMessage} /> : null}
    </>
  );
}
