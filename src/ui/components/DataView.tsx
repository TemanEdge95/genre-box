import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { SymbolIcon } from "./SymbolIcon";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import IconButton from "@mui/material/IconButton";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { AppController } from "../../app/controller";
import type { MemoryFile } from "../../memory/types";
import { searchSavedArtists, type SavedArtistView } from "../../memory/search";
import { DATA_LAYOUT_KEY } from "../../preferences/keys";
import { normalizeTag, sameTags, uniqueTags, type Tag } from "../../tags/normalize";
import { text } from "../../text";
import { SourceLink } from "./Credit";
import { EmptyList } from "./EmptyList";
import { TagChip } from "./TagChip";

type Layout = "list" | "grid";

function readLayout(storage: Storage): Layout {
  return storage.getItem(DATA_LAYOUT_KEY) === "grid" ? "grid" : "list";
}

/** How many artist cards are drawn at once. The rest stay off the page until asked for. */
export const DATA_PAGE_SIZE = 8;

/** Grid pages stay near the list page size, and always fill every column. */
export function dataGridPageSize(columns: number): number {
  const cols = Math.max(1, columns);
  const rows = Math.max(1, Math.floor(DATA_PAGE_SIZE / cols) || 1);
  return rows * cols;
}

function readColumnCount(node: HTMLElement | null): number {
  if (!node) return 1;
  const tracks = getComputedStyle(node).gridTemplateColumns;
  if (!tracks || tracks === "none") return 1;
  return Math.max(1, tracks.split(/\s+/).filter(Boolean).length);
}

export interface DataEditor {
  dirty: boolean;
  adding: boolean;
  save: () => Promise<void>;
  discard: () => void;
}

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

function GenreTags(props: {
  tags: readonly Tag[];
  draft: string;
  disabled?: boolean;
  onDraft: (value: string) => void;
  onRemove: (tag: Tag) => void;
  onAdd: () => void;
}) {
  return (
    <Box className="data-tags">
      <Typography variant="body2" color="text.secondary">{text.data.source}</Typography>
      {props.tags.length === 0 ? (
        <Typography variant="body2" color="text.secondary">{text.data.none}</Typography>
      ) : (
        <Box className="chips">
          {props.tags.map((tag) => (
            <TagChip
              key={tag}
              tag={tag}
              disabled={props.disabled}
              removeLabel={text.data.removeTag(tag)}
              onRemove={() => props.onRemove(tag)}
            />
          ))}
        </Box>
      )}
      <Box className="add-tag is-inline">
        <TextField
          label={text.plan.addTagLabel}
          value={props.draft}
          placeholder={text.plan.addTagPlaceholder}
          helperText={text.plan.addTagHint}
          disabled={props.disabled}
          fullWidth
          onChange={(event) => props.onDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              props.onAdd();
            }
          }}
        />
        <Button variant="outlined" disabled={props.disabled} startIcon={<SymbolIcon name="add" />} onClick={props.onAdd}>{text.actions.add}</Button>
      </Box>
    </Box>
  );
}

function tagsOf(artist: SavedArtistView, drafts: Record<string, Tag[]>): Tag[] {
  return drafts[artist.artistId] ?? artist.sourceTags;
}

export function DataView(props: { controller: AppController; onEditorChange?: (editor: DataEditor) => void; storage?: Storage }) {
  const storage = props.storage ?? localStorage;
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [layout, setLayout] = useState<Layout>(() => readLayout(storage));
  const [columns, setColumns] = useState(1);
  const listRef = useRef<HTMLDivElement>(null);
  const [file, setFile] = useState<MemoryFile | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Tag[]>>({});
  const [custom, setCustom] = useState<Record<string, string>>({});
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newTags, setNewTags] = useState<Tag[]>([]);
  const [newDraft, setNewDraft] = useState("");
  const [nameTaken, setNameTaken] = useState(false);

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
  const pageSize = layout === "grid" ? dataGridPageSize(columns) : DATA_PAGE_SIZE;
  const pageCount = Math.max(1, Math.ceil(shown.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const visible = shown.slice(safePage * pageSize, (safePage + 1) * pageSize);
  const emptyMessage = !file ? null : artists.length === 0 ? text.data.empty : shown.length === 0 ? text.data.noMatches : null;
  const changes = artists.flatMap((artist) => {
    const tags = uniqueTags(tagsOf(artist, drafts));
    return sameTags(tags, artist.sourceTags) ? [] : [{ artistId: artist.artistId, tags }];
  });
  const dirty = adding ? newName.trim().length > 0 : changes.length > 0;

  async function save() {
    if (adding) {
      const name = newName.trim();
      if (!name) return;
      const saved = await props.controller.addArtist({ name, tags: uniqueTags(newTags) });
      if (!saved) {
        setNameTaken(true);
        return;
      }
      const next = await props.controller.exportMemory();
      setFile(next);
      setAdding(false);
      setNewName("");
      setNewTags([]);
      setNewDraft("");
      setNameTaken(false);
      return;
    }
    if (changes.length === 0) return;
    await props.controller.saveArtistGenres(changes);
    const next = await props.controller.exportMemory();
    setFile(next);
    setDrafts({});
    setCustom({});
  }

  function discard() {
    setAdding(false);
    setNewName("");
    setNewTags([]);
    setNewDraft("");
    setNameTaken(false);
  }

  useEffect(() => {
    props.onEditorChange?.({ dirty, adding, save, discard });
  });

  useLayoutEffect(() => {
    if (layout !== "grid") return;
    const node = listRef.current;
    if (!node) return;
    const update = () => setColumns(readColumnCount(node));
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [layout, visible.length, shown.length]);

  function setArtistTags(artistId: string, tags: Tag[]) {
    setDrafts((current) => ({ ...current, [artistId]: uniqueTags(tags) }));
  }

  function addTag(artist: SavedArtistView) {
    const tag = normalizeTag(custom[artist.artistId] ?? "");
    setCustom((current) => ({ ...current, [artist.artistId]: "" }));
    if (!tag) return;
    const tags = tagsOf(artist, drafts);
    if (tags.includes(tag)) return;
    setArtistTags(artist.artistId, [...tags, tag]);
  }

  function addNewTag() {
    const tag = normalizeTag(newDraft);
    setNewDraft("");
    if (!tag || newTags.includes(tag)) return;
    setNewTags((current) => uniqueTags([...current, tag]));
  }

  function startAdding() {
    setAdding(true);
    setNewName("");
    setNewTags([]);
    setNewDraft("");
    setNameTaken(false);
  }

  async function removeArtist(artistId: string) {
    await props.controller.removeArtist(artistId);
    const next = await props.controller.exportMemory();
    setFile(next);
    setDrafts((current) => {
      const copy = { ...current };
      delete copy[artistId];
      return copy;
    });
    setCustom((current) => {
      const copy = { ...current };
      delete copy[artistId];
      return copy;
    });
  }

  function toggleLayout() {
    const next: Layout = layout === "grid" ? "list" : "grid";
    setLayout(next);
    try {
      storage.setItem(DATA_LAYOUT_KEY, next);
    } catch {
      // The choice still applies for this visit.
    }
  }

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
        disabled={adding}
        fullWidth
        onChange={(event) => {
          setQuery(event.target.value);
          setPage(0);
        }}
      />
      {adding ? (
        <Card className="track-card" variant="outlined">
          <CardContent>
            <TextField
              label={text.data.artistNameLabel}
              value={newName}
              placeholder={text.data.artistNameHint}
              error={nameTaken}
              helperText={nameTaken ? text.data.artistExists : undefined}
              fullWidth
              onChange={(event) => {
                setNewName(event.target.value);
                setNameTaken(false);
              }}
            />
            <Box className="data-group">
              <hr className="card-divider" />
              <GenreTags
                tags={newTags}
                draft={newDraft}
                onDraft={setNewDraft}
                onRemove={(tag) => setNewTags((current) => current.filter((item) => item !== tag))}
                onAdd={addNewTag}
              />
            </Box>
          </CardContent>
        </Card>
      ) : (
        <Button
          className="data-add-artist"
          variant="outlined"
          fullWidth
          startIcon={<SymbolIcon name="add" />}
          disabled={changes.length > 0}
          onClick={startAdding}
        >
          {text.data.addArtist}
        </Button>
      )}
      {visible.length > 0 ? (
        <hr className="card-divider data-artists-divider" aria-label={text.data.artistsDivider} />
      ) : null}
      {visible.length > 0 ? (
        <Box className="list-toolbar">
          <Typography variant="body2" color="text.secondary">{text.data.count(shown.length, artists.length)}</Typography>
          <IconButton
            disabled={adding}
            aria-label={layout === "grid" ? text.data.showAsList : text.data.showAsGrid}
            onClick={toggleLayout}
          >
            {layout === "grid" ? <SymbolIcon name="grid_view" /> : <SymbolIcon name="format_list_bulleted" />}
          </IconButton>
        </Box>
      ) : null}
      {visible.length > 0 ? (
        <Box ref={listRef} className={layout === "grid" ? "track-list is-grid" : "track-list"}>
          {visible.map((artist) => (
            <Card key={artist.artistId} className="track-card" variant="outlined">
              <CardContent>
                <Box className="data-artist-heading">
                  <Typography variant="h6" component="h3">{artist.artistName}</Typography>
                  <IconButton
                    aria-label={text.data.removeArtist(artist.artistName)}
                    disabled={adding}
                    onClick={() => void removeArtist(artist.artistId)}
                  >
                    <SymbolIcon name="delete" />
                  </IconButton>
                </Box>
                {artist.artistId.startsWith("manual-") ? null : (
                  <SourceLink brand={props.controller.brand} kind="artist" id={artist.artistId} />
                )}
                <Box className="data-group">
                  <TagLine label={text.data.playlist} tags={artist.playlistTags} />
                </Box>
                <Box className="data-group">
                  <hr className="card-divider" />
                  <GenreTags
                    tags={tagsOf(artist, drafts)}
                    draft={custom[artist.artistId] ?? ""}
                    disabled={adding}
                    onDraft={(value) => setCustom((current) => ({ ...current, [artist.artistId]: value }))}
                    onRemove={(tag) => setArtistTags(artist.artistId, tagsOf(artist, drafts).filter((item) => item !== tag))}
                    onAdd={() => addTag(artist)}
                  />
                </Box>
              </CardContent>
            </Card>
          ))}
        </Box>
      ) : null}
      {pageCount > 1 ? (
        <nav className="pager" aria-label={text.data.pagesLabel}>
          <Button variant="outlined" disabled={adding || safePage === 0} onClick={() => setPage(safePage - 1)}>
            {text.data.previousPage}
          </Button>
          <Typography variant="body2" color="text.secondary">{text.data.page(safePage + 1, pageCount)}</Typography>
          <Button variant="outlined" disabled={adding || safePage >= pageCount - 1} onClick={() => setPage(safePage + 1)}>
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
