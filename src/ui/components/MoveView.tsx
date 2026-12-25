import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { ExpandMoreSymbol, SymbolIcon } from "./SymbolIcon";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import FormControl from "@mui/material/FormControl";
import IconButton from "@mui/material/IconButton";
import ListSubheader from "@mui/material/ListSubheader";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import { SymbolRadio } from "./SymbolRadio";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { samePlaylistName, type CompareCreate, type CompareSide, type MoveDestination, type MoveReview } from "../../compare/find";
import type { LibraryBrand } from "../../library/types";
import { normalizeTag, uniqueTags, type Tag } from "../../tags/normalize";
import { text } from "../../text";
import { useCardLeave } from "../cardLeave";
import { ChoiceBar } from "./ChoiceBar";
import { SourceLink } from "./Credit";
import { EmptyList } from "./EmptyList";
import { HeldTracks } from "./HeldTracks";
import { TagChip } from "./TagChip";

export type MoveFilter = "ask" | "ready" | "skipped" | "creates";

const FILTERS = ["ask", "skipped", "ready", "creates"] as const;
const DRAFT = "draft";
export const MOVE_PAGE_SIZE = 8;
export const MOVE_MENU_PAGE_SIZE = 6;
export const MOVE_TRACK_PAGE_SIZE = 5;

function stateOf(choice: string | undefined): MoveFilter {
  if (!choice) return "ask";
  return choice === "skip" ? "skipped" : "ready";
}

function savedPlaylist(choice: string | undefined): string {
  return choice && choice !== "skip" ? choice : "";
}

function TagRow({ tags }: { tags: readonly Tag[] | undefined }) {
  if (!tags || tags.length === 0) return null;
  return (
    <Box className="chips">
      {tags.map((tag) => (
        <TagChip key={tag} tag={tag} readOnly />
      ))}
    </Box>
  );
}

function SavedTagLine(props: { label: string; tags: readonly Tag[] | undefined }) {
  const tags = props.tags ?? [];
  return (
    <Box className="data-tags">
      <Typography variant="body2" color="text.secondary">{props.label}</Typography>
      {tags.length === 0 ? (
        <Typography variant="body2" color="text.secondary">{text.data.none}</Typography>
      ) : (
        <TagRow tags={tags} />
      )}
    </Box>
  );
}

function PresentSide(props: { side: CompareSide; brand: LibraryBrand }) {
  const [page, setPage] = useState(0);
  const pageCount = Math.max(1, Math.ceil(props.side.tracks.length / MOVE_TRACK_PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const visible = props.side.tracks.slice(safePage * MOVE_TRACK_PAGE_SIZE, (safePage + 1) * MOVE_TRACK_PAGE_SIZE);
  useEffect(() => {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);
  return (
    <div className="compare-side">
      <span className="compare-side-head">
        <span className="track-title">{props.side.playlistName}</span>
      </span>
      <TagRow tags={props.side.tags} />
      <Typography className="compare-track-count" variant="caption" color="text.secondary">
        {text.move.tracks(props.side.tracks.length)}
      </Typography>
      <hr className="card-divider" />
      <ul className="compare-tracks">
        {visible.map((track) => (
          <li key={track.id}>{track.name}</li>
        ))}
      </ul>
      {pageCount > 1 ? (
        <nav className="pager compare-track-pager" aria-label={text.move.trackPagesLabel(props.side.playlistName)}>
          <IconButton className="compare-track-page" color="primary" aria-label={text.move.previousPage} disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>
            <SymbolIcon name="chevron_left" />
          </IconButton>
          <Typography variant="body2" color="text.secondary">{text.move.page(safePage + 1, pageCount)}</Typography>
          <IconButton className="compare-track-page" color="primary" aria-label={text.move.nextPage} disabled={safePage >= pageCount - 1} onClick={() => setPage(safePage + 1)}>
            <SymbolIcon name="chevron_right" />
          </IconButton>
        </nav>
      ) : null}
      <hr className="card-divider" />
      <SourceLink brand={props.brand} kind="playlist" id={props.side.playlistId} />
    </div>
  );
}

function MenuChrome(props: {
  className: string;
  children: ReactNode;
  onKeyDown?: (event: KeyboardEvent<HTMLLIElement>) => void;
  onMouseDown?: (event: MouseEvent<HTMLLIElement>) => void;
}) {
  const ref = useRef<HTMLLIElement>(null);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    node.setAttribute("role", "presentation");
    node.removeAttribute("aria-selected");
  });
  return (
    <ListSubheader ref={ref} className={props.className} onKeyDown={props.onKeyDown} onMouseDown={props.onMouseDown}>
      {props.children}
    </ListSubheader>
  );
}

function EmptyPlaylistChoice() {
  return (
    <span className="compare-side">
      <span className="compare-side-choice">
        <SymbolRadio
          color="primary"
          checked={false}
          tabIndex={-1}
          slotProps={{ input: { "aria-label": text.move.choosePlaylist } }}
        />
        <span className="compare-side-head">
          <span className="track-title">{text.move.choosePlaylist}</span>
        </span>
      </span>
    </span>
  );
}

function PlaylistGridChoice(props: { destination: MoveDestination; present: boolean; chosen: boolean }) {
  return (
    <span className={props.chosen ? "compare-side is-chosen" : "compare-side"}>
      <span className="compare-side-choice">
        <SymbolRadio
          color="primary"
          checked={props.chosen}
          tabIndex={-1}
          slotProps={{ input: { "aria-label": props.destination.playlistName } }}
        />
        <span className="compare-side-head">
          <span className="track-title">{props.destination.playlistName}</span>
        </span>
      </span>
      <TagRow tags={props.destination.tags} />
      {props.present ? null : (
        <Typography variant="caption" color="text.secondary">{text.move.notInPlaylist}</Typography>
      )}
    </span>
  );
}

function CreatedSide(props: {
  artistId: string;
  create: CompareCreate;
  chosen: boolean;
  busy: boolean;
  onSelect: (key: string) => void;
}) {
  return (
    <div className={props.chosen ? "compare-side is-chosen" : "compare-side"}>
      <label className="compare-side-choice">
        <SymbolRadio color="primary" name={`move-${props.artistId}`} checked={props.chosen} disabled={props.busy} onChange={() => props.onSelect(props.create.key)} />
        <span className="compare-side-head">
          <span className="track-title">{props.create.name}</span>
        </span>
      </label>
      <TagRow tags={props.create.tags} />
    </div>
  );
}

function DraftSide(props: {
  artistId: string;
  name: string;
  tags: Tag[];
  draft: string;
  nameTaken: boolean;
  busy: boolean;
  chosen: boolean;
  onName: (name: string) => void;
  onDraft: (value: string) => void;
  onAddTag: () => void;
  onRemoveTag: (tag: Tag) => void;
  onSelect: () => void;
}) {
  return (
    <div className={props.chosen ? "compare-side is-chosen" : "compare-side"}>
      <label className="compare-side-choice">
        <SymbolRadio color="primary" name={`move-${props.artistId}`} checked={props.chosen} disabled={props.busy} onChange={props.onSelect} />
        <span className="compare-side-head">
          <span className="track-title">{text.move.newPlaylist}</span>
        </span>
      </label>
      <TextField
        label={text.move.playlistNameLabel}
        value={props.name}
        error={props.nameTaken}
        helperText={props.nameTaken ? text.move.playlistExists : text.move.playlistNameHint}
        disabled={props.busy}
        fullWidth
        onChange={(event) => props.onName(event.target.value)}
      />
      <TagRow tags={props.tags} />
      <Box className="add-tag is-inline">
        <TextField
          label={text.plan.addTagLabel}
          value={props.draft}
          placeholder={text.plan.addTagPlaceholder}
          helperText={text.plan.addTagHint}
          disabled={props.busy}
          fullWidth
          onChange={(event) => props.onDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              props.onAddTag();
            }
          }}
        />
        <Button variant="outlined" disabled={props.busy} startIcon={<SymbolIcon name="add" />} onClick={props.onAddTag}>{text.actions.addTag}</Button>
      </Box>
    </div>
  );
}

function CreateEditor(props: {
  create: CompareCreate;
  playlistNames: string[];
  otherCreateNames: string[];
  busy: boolean;
  onUpdate?: (key: string, playlist: { name: string; tags: Tag[] }) => boolean;
  onRemove?: (key: string) => void;
}) {
  const [name, setName] = useState(props.create.name);
  const [tags, setTags] = useState(props.create.tags);
  const [draft, setDraft] = useState("");
  const [nameTaken, setNameTaken] = useState(false);
  useEffect(() => {
    setName(props.create.name);
    setTags(props.create.tags);
    setNameTaken(false);
  }, [props.create.name, props.create.tags]);
  function save(nextName: string, nextTags: Tag[]) {
    const trimmed = nextName.trim();
    if (!trimmed) {
      setName(props.create.name);
      return;
    }
    if ([...props.playlistNames, ...props.otherCreateNames].some((entry) => samePlaylistName(entry, trimmed))) {
      setNameTaken(true);
      return;
    }
    setNameTaken(false);
    if (props.onUpdate?.(props.create.key, { name: trimmed, tags: nextTags }) === false) {
      setNameTaken(true);
      return;
    }
    setName(trimmed);
    setTags(nextTags);
  }
  function addTag() {
    const tag = normalizeTag(draft);
    setDraft("");
    if (!tag || tags.includes(tag)) return;
    save(name, uniqueTags([...tags, tag]));
  }
  return (
    <div className="compare-side is-create-editor">
      <TextField
        label={text.move.playlistNameFor(props.create.name)}
        value={name}
        error={nameTaken}
        helperText={nameTaken ? text.move.playlistExists : text.move.playlistNameHint}
        disabled={props.busy}
        fullWidth
        onChange={(event) => {
          setName(event.target.value);
          setNameTaken(false);
        }}
        onBlur={() => {
          if (name.trim() !== props.create.name) save(name, tags);
        }}
      />
      <TagRow tags={tags} />
      <Box className="add-tag is-inline">
        <TextField
          label={text.plan.addTagLabel}
          value={draft}
          placeholder={text.plan.addTagPlaceholder}
          helperText={text.plan.addTagHint}
          disabled={props.busy}
          fullWidth
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              addTag();
            }
          }}
        />
        <Button variant="outlined" disabled={props.busy} startIcon={<SymbolIcon name="add" />} onClick={addTag}>{text.actions.addTag}</Button>
      </Box>
      <Button className="compare-remove" variant="outlined" disabled={props.busy} startIcon={<SymbolIcon name="delete" />} aria-label={text.move.removePlaylist(props.create.name)} onClick={() => props.onRemove?.(props.create.key)}>
        {text.actions.remove}
      </Button>
    </div>
  );
}

function MoveCard(props: {
  group: MoveReview["groups"][number];
  choice: string | undefined;
  destinations: MoveDestination[];
  creates: CompareCreate[];
  playlistNames: string[];
  brand: LibraryBrand;
  busy: boolean;
  onChoose: (artistId: string, choice: string | "skip") => void;
  onCreate?: (artistId: string, playlist: { name: string; tags: Tag[] }) => boolean;
}) {
  const saved = savedPlaylist(props.choice);
  const firstPlaylist = props.destinations[0]?.playlistId ?? "";
  const [selected, setSelected] = useState(saved || firstPlaylist);
  const [query, setQuery] = useState("");
  const [menuPage, setMenuPage] = useState(0);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [tags, setTags] = useState<Tag[]>([]);
  const [draft, setDraft] = useState("");
  const [nameTaken, setNameTaken] = useState(false);
  const present = new Set(props.group.sides.map((side) => side.playlistId));
  const needle = query.trim().toLowerCase();
  const selectedDestination = props.destinations.find((destination) => destination.playlistId === selected);
  const matches = props.destinations.filter((destination) => !needle || destination.playlistName.toLowerCase().includes(needle));
  const menuPageCount = Math.max(1, Math.ceil(matches.length / MOVE_MENU_PAGE_SIZE));
  const safeMenuPage = Math.min(menuPage, menuPageCount - 1);
  const pageIds = new Set(matches.slice(safeMenuPage * MOVE_MENU_PAGE_SIZE, (safeMenuPage + 1) * MOVE_MENU_PAGE_SIZE).map((destination) => destination.playlistId));
  useEffect(() => {
    if (menuPage !== safeMenuPage) setMenuPage(safeMenuPage);
  }, [menuPage, safeMenuPage]);
  useEffect(() => {
    setSelected(saved || firstPlaylist);
  }, [saved, firstPlaylist]);
  function addTag() {
    const tag = normalizeTag(draft);
    setDraft("");
    if (!tag || tags.includes(tag)) return;
    setTags((current) => uniqueTags([...current, tag]));
  }
  function startAdding() {
    setAdding(true);
    setSelected(DRAFT);
    setName("");
    setTags([]);
    setDraft("");
    setNameTaken(false);
  }
  const canSave = selected === DRAFT ? name.trim().length > 0 : Boolean(selected) && selected !== saved;
  return (
    <Card className="track-card">
      <CardContent>
        <Typography variant="h6" component="h3">{props.group.artistName}</Typography>
        <SavedTagLine label={text.data.source} tags={props.group.sourceTags} />
        <hr className="card-divider" />
        <Typography variant="body2" color="text.secondary">{props.choice === "skip" ? text.move.skipped : text.move.inPlaylists(props.group.sides.length)}</Typography>
        <Box className="compare-sides">
          {props.group.sides.map((side) => (
            <PresentSide key={side.playlistId} side={side} brand={props.brand} />
          ))}
        </Box>
        <HeldTracks
          tracks={props.group.heldTracks ?? []}
          heading={text.move.heldTracks}
          previousLabel={text.move.previousPage}
          nextLabel={text.move.nextPage}
          pageLabel={text.move.page}
          pagesAria={text.move.heldTracks}
          busy={props.busy}
        />
        <Typography className="move-to-title" variant="h6" component="h4" id={`move-to-${props.group.artistId}`}>
          <SymbolIcon name="arrow_downward" color="primary" />
          {text.move.destinations}
        </Typography>
        <FormControl fullWidth className="locale-select move-select">
          <Select
            labelId={`move-to-${props.group.artistId}`}
            value={props.destinations.some((destination) => destination.playlistId === selected) ? selected : ""}
            displayEmpty
            disabled={props.busy}
            IconComponent={ExpandMoreSymbol}
            MenuProps={{
              autoFocus: false,
              slotProps: {
                paper: { className: "locale-menu move-menu" },
                list: { className: "compare-sides move-playlist-grid" },
              },
            }}
            renderValue={() => (
              selectedDestination ? (
                <PlaylistGridChoice
                  destination={selectedDestination}
                  present={present.has(selectedDestination.playlistId)}
                  chosen
                />
              ) : (
                <EmptyPlaylistChoice />
              )
            )}
            onChange={(event) => {
              setSelected(event.target.value);
            }}
            onClose={() => {
              setQuery("");
              setMenuPage(0);
            }}
          >
            <MenuChrome
              className="move-playlist-search"
              onKeyDown={(event) => event.stopPropagation()}
              onMouseDown={(event) => event.stopPropagation()}
            >
              <TextField
                label={text.playlists.searchLabel}
                type="search"
                value={query}
                disabled={props.busy}
                fullWidth
                onChange={(event) => {
                  setQuery(event.target.value);
                  setMenuPage(0);
                }}
              />
            </MenuChrome>
            {matches.length === 0 ? (
              <MenuChrome className="move-playlist-empty">{text.playlists.noMatches}</MenuChrome>
            ) : null}
            {props.destinations.map((destination) => (
              <MenuItem
                key={destination.playlistId}
                value={destination.playlistId}
                className={selected === destination.playlistId ? "is-chosen" : undefined}
                sx={{ display: matches.some((item) => item.playlistId === destination.playlistId) && pageIds.has(destination.playlistId) ? undefined : "none" }}
              >
                <PlaylistGridChoice
                  destination={destination}
                  present={present.has(destination.playlistId)}
                  chosen={selected === destination.playlistId}
                />
              </MenuItem>
            ))}
            {menuPageCount > 1 ? (
              <MenuChrome
                className="move-playlist-pager"
                onKeyDown={(event) => event.stopPropagation()}
                onMouseDown={(event) => event.stopPropagation()}
              >
                <Button variant="outlined" disabled={props.busy || safeMenuPage === 0} onClick={() => setMenuPage(safeMenuPage - 1)}>
                  {text.move.previousPage}
                </Button>
                <Typography variant="body2" color="text.secondary">{text.move.page(safeMenuPage + 1, menuPageCount)}</Typography>
                <Button variant="outlined" disabled={props.busy || safeMenuPage >= menuPageCount - 1} onClick={() => setMenuPage(safeMenuPage + 1)}>
                  {text.move.nextPage}
                </Button>
              </MenuChrome>
            ) : null}
          </Select>
        </FormControl>
        <hr className="card-divider compare-choices-divider" />
        <Typography variant="body2" color="text.secondary">{text.move.additionalChoices}</Typography>
        <Box className="compare-sides compare-creates">
          {props.creates.map((create) => (
            <CreatedSide key={create.key} artistId={props.group.artistId} create={create} chosen={selected === create.key} busy={props.busy} onSelect={setSelected} />
          ))}
          {adding ? (
            <DraftSide
              artistId={props.group.artistId}
              name={name}
              tags={tags}
              draft={draft}
              nameTaken={nameTaken}
              busy={props.busy}
              chosen={selected === DRAFT}
              onName={(value) => {
                setName(value);
                setNameTaken(false);
              }}
              onDraft={setDraft}
              onAddTag={addTag}
              onRemoveTag={(tag) => setTags((current) => current.filter((item) => item !== tag))}
              onSelect={() => setSelected(DRAFT)}
            />
          ) : null}
        </Box>
        <Button className="compare-add" variant="outlined" fullWidth startIcon={<SymbolIcon name="add" />} disabled={props.busy || adding} onClick={startAdding}>
          {text.actions.add}
        </Button>
        <hr className="card-divider compare-actions-divider" />
        <Box className="actions">
          <Button className="skip-action" variant="outlined" disabled={props.busy} onClick={() => props.onChoose(props.group.artistId, "skip")}>{text.actions.skipArtist}</Button>
          <Button
            className="compare-save"
            variant="contained"
            disabled={props.busy || !canSave}
            onClick={() => {
              if (selected === DRAFT) {
                const nextName = name.trim();
                if (props.playlistNames.some((entry) => samePlaylistName(entry, nextName))) {
                  setNameTaken(true);
                  return;
                }
                if (props.onCreate?.(props.group.artistId, { name: nextName, tags }) === false) {
                  setNameTaken(true);
                  return;
                }
                return;
              }
              props.onChoose(props.group.artistId, selected);
            }}
          >
            {text.actions.saveChoice}
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}

export function MoveView(props: {
  review: MoveReview;
  brand: LibraryBrand;
  filter: MoveFilter;
  onFilter: (filter: MoveFilter) => void;
  onChoose: (artistId: string, choice: string | "skip") => void;
  onCreate?: (artistId: string, playlist: { name: string; tags: Tag[] }) => boolean;
  onUpdateCreate?: (key: string, playlist: { name: string; tags: Tag[] }) => boolean;
  onRemoveCreate?: (key: string) => void;
  busy: boolean;
}) {
  const creates = props.review.creates ?? [];
  const playlistNames = props.review.playlistNames ?? [];
  const counts: Record<MoveFilter, number> = { ask: 0, ready: 0, skipped: 0, creates: creates.length };
  for (const group of props.review.groups) counts[stateOf(props.review.choices[group.artistId])] += 1;
  const shown = props.filter === "creates" ? [] : props.review.groups.filter((group) => stateOf(props.review.choices[group.artistId]) === props.filter);
  const [page, setPage] = useState(0);
  const pageCount = Math.max(1, Math.ceil(shown.length / MOVE_PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const visible = shown.slice(safePage * MOVE_PAGE_SIZE, (safePage + 1) * MOVE_PAGE_SIZE);
  useEffect(() => {
    setPage(0);
  }, [props.filter]);
  useEffect(() => {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);
  const { leaving, leaveThen } = useCardLeave();
  function choose(artistId: string, choice: string | "skip") {
    const next = choice === "skip" ? "skipped" : "ready";
    if (next !== props.filter) {
      leaveThen(artistId, () => props.onChoose(artistId, choice));
      return;
    }
    props.onChoose(artistId, choice);
  }
  function create(artistId: string, playlist: { name: string; tags: Tag[] }) {
    if (props.filter === "ask") {
      leaveThen(artistId, () => {
        props.onCreate?.(artistId, playlist);
      });
      return true;
    }
    return props.onCreate?.(artistId, playlist) ?? false;
  }
  const emptyCreates = props.filter === "creates" && creates.length === 0;
  return (
    <>
      {props.review.groups.length === 0 ? <Typography className="banner">{text.move.nothingToMove}</Typography> : null}
      <ChoiceBar
        label={text.plan.filtersLabel}
        value={props.filter}
        onChange={props.onFilter}
        options={FILTERS.map((name) => ({ value: name, label: text.plan.filters[name], count: counts[name] }))}
      />
      {props.filter === "creates" ? (
        emptyCreates ? <EmptyList /> : (
          <Card className="plan-card">
            <CardContent>
              <Typography variant="h5" component="h2">{text.plan.createsTitle}</Typography>
              <Box className="compare-sides">
                {creates.map((create) => (
                  <CreateEditor
                    key={create.key}
                    create={create}
                    playlistNames={playlistNames}
                    otherCreateNames={creates.filter((entry) => entry.key !== create.key).map((entry) => entry.name)}
                    busy={props.busy}
                    onUpdate={props.onUpdateCreate}
                    onRemove={props.onRemoveCreate}
                  />
                ))}
              </Box>
            </CardContent>
          </Card>
        )
      ) : (
        <Box key={props.filter} className="track-list motion-screen">
          {shown.length === 0 ? <EmptyList /> : null}
          {visible.map((group) => (
            <div key={group.artistId} className={leaving === group.artistId ? "track-slot is-leaving" : "track-slot"}>
              <MoveCard
                group={group}
                choice={props.review.choices[group.artistId]}
                destinations={props.review.destinations}
                creates={creates}
                playlistNames={playlistNames}
                brand={props.brand}
                busy={props.busy || leaving !== null}
                onChoose={choose}
                onCreate={create}
              />
            </div>
          ))}
        </Box>
      )}
      {props.filter !== "creates" && pageCount > 1 ? (
        <nav className="pager" aria-label={text.move.pagesLabel}>
          <Button variant="outlined" disabled={props.busy || safePage === 0} onClick={() => setPage(safePage - 1)}>
            {text.move.previousPage}
          </Button>
          <Typography variant="body2" color="text.secondary">{text.move.page(safePage + 1, pageCount)}</Typography>
          <Button variant="outlined" disabled={props.busy || safePage >= pageCount - 1} onClick={() => setPage(safePage + 1)}>
            {text.move.nextPage}
          </Button>
        </nav>
      ) : null}
    </>
  );
}
