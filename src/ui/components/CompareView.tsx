import { useEffect, useState } from "react";
import { SymbolIcon } from "./SymbolIcon";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import IconButton from "@mui/material/IconButton";
import { SymbolRadio } from "./SymbolRadio";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { samePlaylistName, type CompareCreate, type CompareReview } from "../../compare/find";
import type { LibraryBrand } from "../../library/types";
import { normalizeTag, uniqueTags, type Tag } from "../../tags/normalize";
import { text } from "../../text";
import { useCardLeave } from "../cardLeave";
import { ChoiceBar } from "./ChoiceBar";
import { SourceLink } from "./Credit";
import { EmptyList } from "./EmptyList";
import { HeldTracks } from "./HeldTracks";
import { TagChip } from "./TagChip";

export type CompareFilter = "ask" | "ready" | "skipped" | "creates";

const FILTERS = ["ask", "skipped", "ready", "creates"] as const;
const DRAFT = "draft";

/** How many compare cards are drawn at once. The rest stay off the page until asked for. */
export const COMPARE_PAGE_SIZE = 8;

/** How many tracks a compare playlist card shows at once. */
export const COMPARE_TRACK_PAGE_SIZE = 5;

function stateOf(choice: string | undefined): CompareFilter {
  if (!choice) return "ask";
  return choice === "skip" ? "skipped" : "ready";
}

function savedPlaylist(choice: string | undefined): string {
  return choice && choice !== "skip" ? choice : "";
}

function CompareSide(props: {
  artistId: string;
  side: CompareReview["groups"][number]["sides"][number];
  chosen: boolean;
  brand: LibraryBrand;
  busy: boolean;
  onSelect: (playlistId: string) => void;
}) {
  const [page, setPage] = useState(0);
  const pageCount = Math.max(1, Math.ceil(props.side.tracks.length / COMPARE_TRACK_PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const visible = props.side.tracks.slice(safePage * COMPARE_TRACK_PAGE_SIZE, (safePage + 1) * COMPARE_TRACK_PAGE_SIZE);
  useEffect(() => {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);
  return (
    <div className={props.chosen ? "compare-side is-chosen" : "compare-side"}>
      <label className="compare-side-choice">
        <SymbolRadio
          color="primary"
          name={`keep-${props.artistId}`}
          checked={props.chosen}
          disabled={props.busy}
          onChange={() => props.onSelect(props.side.playlistId)}
        />
        <span className="compare-side-head">
          <span className="track-title">{props.side.playlistName}</span>
        </span>
      </label>
      <Typography className="compare-track-count" variant="caption" color="text.secondary">
        {text.compare.tracks(props.side.tracks.length)}
      </Typography>
      <hr className="card-divider" />
      <ul className="compare-tracks">
        {visible.map((track) => (
          <li key={track.id}>{track.name}</li>
        ))}
      </ul>
      {pageCount > 1 ? (
        <nav className="pager compare-track-pager" aria-label={text.compare.trackPagesLabel(props.side.playlistName)}>
          <IconButton
            className="compare-track-page"
            color="primary"
            aria-label={text.compare.previousPage}
            disabled={props.busy || safePage === 0}
            onClick={() => setPage(safePage - 1)}
          >
            <SymbolIcon name="chevron_left" />
          </IconButton>
          <Typography variant="body2" color="text.secondary">{text.compare.page(safePage + 1, pageCount)}</Typography>
          <IconButton
            className="compare-track-page"
            color="primary"
            aria-label={text.compare.nextPage}
            disabled={props.busy || safePage >= pageCount - 1}
            onClick={() => setPage(safePage + 1)}
          >
            <SymbolIcon name="chevron_right" />
          </IconButton>
        </nav>
      ) : null}
      <hr className="card-divider" />
      <SourceLink brand={props.brand} kind="playlist" id={props.side.playlistId} />
    </div>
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
        <SymbolRadio
          color="primary"
          name={`keep-${props.artistId}`}
          checked={props.chosen}
          disabled={props.busy}
          onChange={() => props.onSelect(props.create.key)}
        />
        <span className="compare-side-head">
          <span className="track-title">{props.create.name}</span>
        </span>
      </label>
      {props.create.tags.length > 0 ? (
        <Box className="chips">
          {props.create.tags.map((tag) => (
            <TagChip key={tag} tag={tag} readOnly />
          ))}
        </Box>
      ) : null}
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
  onName: (name: string) => void;
  onDraft: (value: string) => void;
  onAddTag: () => void;
  onRemoveTag: (tag: Tag) => void;
  onSelect: () => void;
}) {
  return (
    <div className="compare-side is-chosen">
      <label className="compare-side-choice">
        <SymbolRadio color="primary" name={`keep-${props.artistId}`} checked disabled={props.busy} onChange={props.onSelect} />
        <span className="compare-side-head">
          <span className="track-title">{text.compare.newPlaylist}</span>
        </span>
      </label>
      <TextField
        label={text.compare.playlistNameLabel}
        value={props.name}
        error={props.nameTaken}
        helperText={props.nameTaken ? text.compare.playlistExists : text.compare.playlistNameHint}
        disabled={props.busy}
        fullWidth
        onChange={(event) => props.onName(event.target.value)}
      />
      {props.tags.length > 0 ? (
        <Box className="chips">
          {props.tags.map((tag) => (
            <TagChip
              key={tag}
              tag={tag}
              disabled={props.busy}
              removeLabel={text.data.removeTag(tag)}
              onRemove={() => props.onRemoveTag(tag)}
            />
          ))}
        </Box>
      ) : null}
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
        label={text.compare.playlistNameFor(props.create.name)}
        value={name}
        error={nameTaken}
        helperText={nameTaken ? text.compare.playlistExists : text.compare.playlistNameHint}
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
      {tags.length > 0 ? (
        <Box className="chips">
          {tags.map((tag) => (
            <TagChip
              key={tag}
              tag={tag}
              disabled={props.busy}
              removeLabel={text.data.removeTag(tag)}
              onRemove={() => save(name, tags.filter((item) => item !== tag))}
            />
          ))}
        </Box>
      ) : null}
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
      <Button
        className="compare-remove"
        variant="outlined"
        disabled={props.busy}
        startIcon={<SymbolIcon name="delete" />}
        aria-label={text.compare.removePlaylist(props.create.name)}
        onClick={() => props.onRemove?.(props.create.key)}
      >
        {text.actions.remove}
      </Button>
    </div>
  );
}

function CompareCard(props: {
  group: CompareReview["groups"][number];
  choice: string | undefined;
  creates: CompareCreate[];
  playlistNames: string[];
  brand: LibraryBrand;
  busy: boolean;
  onChoose: (artistId: string, choice: string | "skip") => void;
  onCreate?: (artistId: string, playlist: { name: string; tags: Tag[] }) => boolean;
}) {
  const saved = savedPlaylist(props.choice);
  const [selected, setSelected] = useState(saved);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [tags, setTags] = useState<Tag[]>([]);
  const [draft, setDraft] = useState("");
  const [nameTaken, setNameTaken] = useState(false);
  useEffect(() => {
    setSelected(saved);
  }, [saved]);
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
        <Typography variant="body2" color="text.secondary">{props.choice === "skip" ? text.compare.skipped : text.compare.inPlaylists(props.group.sides.length)}</Typography>
        <Box className="compare-sides" role="radiogroup" aria-label={text.compare.sidesLabel(props.group.artistName)}>
          {props.group.sides.map((side) => (
            <CompareSide
              key={side.playlistId}
              artistId={props.group.artistId}
              side={side}
              chosen={selected === side.playlistId}
              brand={props.brand}
              busy={props.busy}
              onSelect={setSelected}
            />
          ))}
        </Box>
        <HeldTracks
          tracks={props.group.heldTracks ?? []}
          heading={text.compare.heldTracks}
          previousLabel={text.compare.previousPage}
          nextLabel={text.compare.nextPage}
          pageLabel={text.compare.page}
          pagesAria={text.compare.heldTracks}
          busy={props.busy}
        />
        <hr className="card-divider compare-choices-divider" />
        <Typography variant="body2" color="text.secondary">{text.compare.additionalChoices}</Typography>
        <Box className="compare-sides compare-creates">
          {props.creates.map((create) => (
            <CreatedSide
              key={create.key}
              artistId={props.group.artistId}
              create={create}
              chosen={selected === create.key}
              busy={props.busy}
              onSelect={setSelected}
            />
          ))}
          {adding ? (
            <DraftSide
              artistId={props.group.artistId}
              name={name}
              tags={tags}
              draft={draft}
              nameTaken={nameTaken}
              busy={props.busy}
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

export function CompareView(props: {
  review: CompareReview;
  brand: LibraryBrand;
  filter: CompareFilter;
  onFilter: (filter: CompareFilter) => void;
  onChoose: (artistId: string, choice: string | "skip") => void;
  onCreate?: (artistId: string, playlist: { name: string; tags: Tag[] }) => boolean;
  onUpdateCreate?: (key: string, playlist: { name: string; tags: Tag[] }) => boolean;
  onRemoveCreate?: (key: string) => void;
  busy: boolean;
}) {
  const creates = props.review.creates ?? [];
  const playlistNames = props.review.playlistNames ?? [];
  const counts: Record<CompareFilter, number> = { ask: 0, ready: 0, skipped: 0, creates: creates.length };
  for (const group of props.review.groups) counts[stateOf(props.review.choices[group.artistId])] += 1;
  const shown = props.filter === "creates" ? [] : props.review.groups.filter((group) => stateOf(props.review.choices[group.artistId]) === props.filter);
  const [page, setPage] = useState(0);
  const pageCount = Math.max(1, Math.ceil(shown.length / COMPARE_PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const visible = shown.slice(safePage * COMPARE_PAGE_SIZE, (safePage + 1) * COMPARE_PAGE_SIZE);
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
      {props.review.groups.length === 0 ? <Typography className="banner">{text.compare.nothingToMove}</Typography> : null}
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
              <CompareCard
                group={group}
                choice={props.review.choices[group.artistId]}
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
        <nav className="pager" aria-label={text.compare.pagesLabel}>
          <Button variant="outlined" disabled={props.busy || safePage === 0} onClick={() => setPage(safePage - 1)}>
            {text.compare.previousPage}
          </Button>
          <Typography variant="body2" color="text.secondary">{text.compare.page(safePage + 1, pageCount)}</Typography>
          <Button variant="outlined" disabled={props.busy || safePage >= pageCount - 1} onClick={() => setPage(safePage + 1)}>
            {text.compare.nextPage}
          </Button>
        </nav>
      ) : null}
    </>
  );
}
