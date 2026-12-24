import { useEffect, useState } from "react";
import { SymbolIcon } from "./SymbolIcon";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormLabel from "@mui/material/FormLabel";
import { SymbolRadio } from "./SymbolRadio";
import RadioGroup from "@mui/material/RadioGroup";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { artistGroupKey, nothingToWrite, type Plan, type PlanRow } from "../../plan/build";
import { mainArtistOf } from "../../tags/resolve";
import type { ChoiceScope } from "../../tags/resolve";
import type { LibraryBrand, LibraryLinkKind } from "../../library/types";
import { normalizeTag, type Tag } from "../../tags/normalize";
import { text } from "../../text";
import { useCardLeave } from "../cardLeave";
import { ChoiceBar } from "./ChoiceBar";
import { SourceLink } from "./Credit";
import { EmptyList } from "./EmptyList";
import { TagChip } from "./TagChip";

export type Filter = "ready" | "ask" | "skipped" | "creates";

/** Tags checked when the card opens. A saved carry-over replaces the top suggestion. */
function checkedTags(row: PlanRow): Tag[] {
  if (row.tags.length > 0) return row.tags;
  if (row.state === "ask" && row.preselected && row.preselected.length > 0) return row.preselected;
  const top = row.state === "ask" ? row.suggestions[0] : undefined;
  return top ? [top] : [];
}

const FILTERS = ["ask", "ready", "skipped", "creates"] as const;

/** How many plan cards are drawn at once. The rest stay off the page until asked for. */
export const PLAN_PAGE_SIZE = 8;

/** The one library page a plan card opens: the artist, or the track, episode, or album. */
function cardLink(row: PlanRow, byArtists: boolean): { kind: LibraryLinkKind; id: string } | null {
  if (byArtists) {
    const artist = mainArtistOf(row.item.artists);
    return artist?.id ? { kind: "artist", id: artist.id } : null;
  }
  if (row.item.kind === "episode" && row.item.id) return { kind: "episode", id: row.item.id };
  if (row.item.kind === "track" && row.item.id) return { kind: "track", id: row.item.id };
  if (row.item.albumId) return { kind: "album", id: row.item.albumId };
  return null;
}

function RenameField(props: { label: string; name: string; disabled?: boolean; onRename: (name: string) => void }) {
  const [value, setValue] = useState(props.name);
  return (
    <TextField
      label={props.label}
      value={value}
      helperText={text.plan.renameHint}
      disabled={props.disabled}
      fullWidth
      onChange={(event) => setValue(event.target.value)}
      onBlur={() => {
        if (value !== props.name) props.onRename(value);
      }}
    />
  );
}

/** One row per set of artists. Tracks with no artist id, and anything that is not a track, stay as they are. */
function uniqueByArtists(rows: PlanRow[]): PlanRow[] {
  const seen = new Set<string>();
  const shown: PlanRow[] = [];
  for (const row of rows) {
    const key = row.item.kind === "track" && row.state !== "skipped" ? artistGroupKey(row.item) : null;
    if (key !== null) {
      if (seen.has(key)) continue;
      seen.add(key);
    }
    shown.push(row);
  }
  return shown;
}

function RowEditor({
  row,
  brand,
  scope,
  covered,
  onSave,
  onAskAgain,
  disabled,
}: {
  row: PlanRow;
  brand: LibraryBrand;
  scope: ChoiceScope;
  /** How many tracks of the plan one saved choice reaches in the chosen scope, this one included. */
  covered: number;
  onSave: (rowKey: string, tags: Tag[], scope: ChoiceScope) => void | Promise<void>;
  onAskAgain: (rowKey: string) => void | Promise<void>;
  disabled?: boolean;
}) {
  const [selected, setSelected] = useState<Tag[]>(() => checkedTags(row));
  const carried = (row.preselected ?? []).join("\0");
  useEffect(() => {
    if (row.state === "ask" && row.preselected && row.preselected.length > 0) setSelected(row.preselected);
  }, [carried, row.state, row.preselected]);
  const [custom, setCustom] = useState("");
  if (row.state === "skipped") {
    const link = cardLink(row, false);
    return (
      <Card className="track-card is-skipped" variant="outlined">
        <CardContent className="track-card-body">
          <Typography className="track-title">
            <SymbolIcon name="album" aria-hidden="true" />
            {row.item.name}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {row.skipReason === "excluded" ? text.plan.skippedExcluded : text.plan.skippedRow}
          </Typography>
          {link ? <SourceLink brand={brand} kind={link.kind} id={link.id} /> : null}
          {row.skipReason === "excluded" ? null : (
            <Box className="actions">
              <Button variant="outlined" disabled={disabled} onClick={() => void onAskAgain(row.key)}>
                {text.actions.askAgain}
              </Button>
            </Box>
          )}
        </CardContent>
      </Card>
    );
  }
  const suggestions = [...new Set([...(row.preselected ?? []), ...row.tags, ...row.suggestions, ...selected])];
  // The choice reaches every track by these artists, so the card is about the artists, not the track.
  const byArtists = scope === "artist" && artistGroupKey(row.item) !== null;
  const artistNames = scope === "artist"
    ? (mainArtistOf(row.item.artists)?.name ?? "")
    : row.item.artists.map((artist) => artist.name).join(", ");
  const link = cardLink(row, byArtists);
  function addCustom() {
    const tag = normalizeTag(custom);
    if (!tag) return;
    setSelected((current) => (current.includes(tag) ? current : [...current, tag]));
    setCustom("");
  }
  return (
    <Card className="track-card" variant="outlined">
      <CardContent>
        <Box className="track-heading">
          {byArtists ? (
            <Typography variant="h6" component="h3">
              <SymbolIcon name="account_circle" aria-hidden="true" />
              {artistNames}
            </Typography>
          ) : (
            <>
              <Typography variant="h6" component="h3">
                <SymbolIcon name="album" aria-hidden="true" />
                {row.item.name}
              </Typography>
              <Typography variant="body2" color="text.secondary">{artistNames}</Typography>
            </>
          )}
          {link ? <SourceLink brand={brand} kind={link.kind} id={link.id} /> : null}
        </Box>
        <Box className="chips" role="group" aria-label={text.plan.tagsLabel}>
          {suggestions.map((tag) => {
            const on = selected.includes(tag);
            return (
              <TagChip
                key={tag}
                tag={tag}
                selected={on}
                disabled={disabled}
                onClick={() =>
                  setSelected((current) => (current.includes(tag) ? current.filter((item) => item !== tag) : [...current, tag]))
                }
              />
            );
          })}
        </Box>
        <Box className="add-tag">
          <TextField
            label={text.plan.addTagLabel}
            value={custom}
            placeholder={text.plan.addTagPlaceholder}
            helperText={text.plan.addTagHint}
            disabled={disabled}
            fullWidth
            onChange={(event) => setCustom(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addCustom();
              }
            }}
          />
          <Button variant="outlined" disabled={disabled} startIcon={<SymbolIcon name="add" />} onClick={addCustom}>{text.actions.addTag}</Button>
        </Box>
        {row.destinations.length > 0 ? (
          <ul className="destinations">
            {row.destinations.map((destination) => (
              <li
                key={destination.kind === "existing" ? destination.playlistId : destination.key}
                className={
                  destination.kind === "create" ? "is-create" : destination.alreadyPresent ? "is-present" : undefined
                }
              >
                <SymbolIcon name="arrow_forward" className="destination-arrow" aria-hidden="true" />
                {destination.kind === "existing" ? (
                  <a
                    className="destination-link"
                    href={brand.linkFor("playlist", destination.playlistId).href}
                    title={text.library.openIn(brand.name)}
                    target={brand.linkFor("playlist", destination.playlistId).target}
                    rel={brand.linkFor("playlist", destination.playlistId).rel}
                  >
                    {text.plan.destinationExisting(destination.name, destination.alreadyPresent)}
                  </a>
                ) : (
                  text.plan.destinationCreate(destination.name)
                )}
              </li>
            ))}
          </ul>
        ) : null}
        <Box className="actions">
          <Button
            variant="contained"
            disabled={disabled || selected.length === 0}
            onClick={() => void onSave(row.key, selected, scope)}
          >
            {covered > 1 ? text.actions.saveChoiceForTracks(covered) : text.actions.saveChoice}
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}

export function PlanView(props: {
  plan: Plan;
  brand: LibraryBrand;
  filter: Filter;
  onFilter: (filter: Filter) => void;
  onSaveRow: (rowKey: string, tags: Tag[], scope: ChoiceScope) => Promise<void>;
  onRename: (key: string, name: string) => Promise<void>;
  onAskAgain: (rowKey: string) => Promise<void>;
  onRemoveCreate: (key: string) => Promise<void>;
  busy: boolean;
}) {
  const counts: Record<Filter, number> = {
    ready: props.plan.rows.filter((row) => row.state === "ready").length,
    ask: props.plan.rows.filter((row) => row.state === "ask").length,
    skipped: props.plan.rows.filter((row) => row.state === "skipped").length,
    creates: props.plan.creates.length,
  };
  const [scope, setScope] = useState<ChoiceScope>("artist");
  const [page, setPage] = useState(0);
  const byArtists = new Map<string, number>();
  for (const row of props.plan.rows) {
    const key = row.state === "skipped" ? null : artistGroupKey(row.item);
    if (key !== null) byArtists.set(key, (byArtists.get(key) ?? 0) + 1);
  }
  const coveredBy = (row: PlanRow) => {
    const key = scope === "artist" && row.state !== "skipped" ? artistGroupKey(row.item) : null;
    return key === null ? 1 : (byArtists.get(key) ?? 1);
  };
  const { leaving, leaveThen } = useCardLeave();
  const rows = props.plan.rows.filter((row) => {
    if (props.filter === "creates") return row.destinations.some((destination) => destination.kind === "create");
    return row.state === props.filter;
  });
  // Artist mode is one choice per set of artists, so the list shows that set once.
  const shown = scope === "artist" ? uniqueByArtists(rows) : rows;
  const pageCount = Math.max(1, Math.ceil(shown.length / PLAN_PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const visible = shown.slice(safePage * PLAN_PAGE_SIZE, (safePage + 1) * PLAN_PAGE_SIZE);
  useEffect(() => {
    setPage(0);
  }, [props.filter, scope]);
  useEffect(() => {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);
  return (
    <fieldset className={props.busy ? "plan-block is-blocked" : "plan-block"} disabled={props.busy}>
      {nothingToWrite(props.plan) ? <Typography className="banner">{text.plan.nothingToWrite}</Typography> : null}
      {props.plan.lookupFailed ? (
        <Typography role="status" className="banner banner-error">{text.plan.lookupFailed(props.plan.lookupFailed)}</Typography>
      ) : null}
      <ChoiceBar
        label={text.plan.filtersLabel}
        value={props.filter}
        onChange={props.onFilter}
        options={FILTERS.map((name) => ({ value: name, label: text.plan.filters[name], count: counts[name] }))}
      />
      {counts[props.filter] === 0 ? (
        <EmptyList />
      ) : (
        <Card className="plan-card">
          <CardContent>
            {props.filter === "creates" ? (
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="h5" component="h2">{text.plan.createsTitle}</Typography>
                  {props.plan.creates.map((create) => (
                    <Box key={create.key} className="plan-create">
                      <RenameField
                        label={text.plan.renameLabel(create.tags)}
                        name={create.name}
                        disabled={props.busy}
                        onRename={(name) => void props.onRename(create.key, name)}
                      />
                      <Button
                        className="plan-remove"
                        variant="outlined"
                        disabled={props.busy}
                        startIcon={<SymbolIcon name="delete" />}
                        aria-label={text.plan.removePlaylist(create.name)}
                        onClick={() => void props.onRemoveCreate(create.key)}
                      >
                        {text.actions.remove}
                      </Button>
                    </Box>
                  ))}
                </CardContent>
              </Card>
            ) : null}
            {props.filter === "ask" || props.filter === "ready" ? (
              <FormControl className="scope" disabled={props.busy}>
                <FormLabel id="choice-scope">{text.plan.scope.label}</FormLabel>
                <RadioGroup
                  aria-labelledby="choice-scope"
                  value={scope}
                  onChange={(_, value) => setScope(value as ChoiceScope)}
                >
                  <FormControlLabel value="artist" control={<SymbolRadio color="primary" />} label={text.plan.scope.artist} />
                  <FormControlLabel value="track" control={<SymbolRadio color="primary" />} label={text.plan.scope.track} />
                </RadioGroup>
                <Typography variant="body2" color="text.secondary">{scope === "artist" ? text.plan.scope.hintArtist : text.plan.scope.hintTrack}</Typography>
              </FormControl>
            ) : null}
            {(props.filter === "ask" || props.filter === "ready") && shown.length > 0 ? (
              <hr className="card-divider plan-scope-divider" />
            ) : null}
            <Box key={props.filter} className="track-list motion-screen">
              {visible.map((row) => (
                <div key={row.key} className={leaving === row.key ? "track-slot is-leaving" : "track-slot"}>
                  <RowEditor
                    row={row}
                    brand={props.brand}
                    scope={scope}
                    covered={coveredBy(row)}
                    disabled={props.busy || leaving !== null}
                    onAskAgain={(rowKey) => props.onAskAgain(rowKey)}
                    onSave={(rowKey, tags, nextScope) => {
                      if (props.filter === "ask") {
                        leaveThen(rowKey, () => props.onSaveRow(rowKey, tags, nextScope));
                        return;
                      }
                      void props.onSaveRow(rowKey, tags, nextScope);
                    }}
                  />
                </div>
              ))}
            </Box>
            {pageCount > 1 ? (
              <nav className="pager" aria-label={text.plan.pagesLabel}>
                <Button variant="outlined" disabled={props.busy || safePage === 0} onClick={() => setPage(safePage - 1)}>
                  {text.plan.previousPage}
                </Button>
                <Typography variant="body2" color="text.secondary">{text.plan.page(safePage + 1, pageCount)}</Typography>
                <Button variant="outlined" disabled={props.busy || safePage >= pageCount - 1} onClick={() => setPage(safePage + 1)}>
                  {text.plan.nextPage}
                </Button>
              </nav>
            ) : null}
          </CardContent>
        </Card>
      )}
    </fieldset>
  );
}
