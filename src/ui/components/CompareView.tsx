import { useEffect, useState } from "react";
import ChevronLeftRounded from "@mui/icons-material/ChevronLeftRounded";
import ChevronRightRounded from "@mui/icons-material/ChevronRightRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import IconButton from "@mui/material/IconButton";
import Radio from "@mui/material/Radio";
import Typography from "@mui/material/Typography";
import type { CompareReview } from "../../compare/find";
import type { LibraryBrand } from "../../library/types";
import { text } from "../../text";
import { useCardLeave } from "../cardLeave";
import { ChoiceBar } from "./ChoiceBar";
import { SourceLink } from "./Credit";
import { EmptyList } from "./EmptyList";

export type CompareFilter = "ask" | "ready" | "skipped";

const FILTERS = ["ask", "skipped", "ready"] as const;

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
        <Radio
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
            <ChevronLeftRounded />
          </IconButton>
          <Typography variant="body2" color="text.secondary">{text.compare.page(safePage + 1, pageCount)}</Typography>
          <IconButton
            className="compare-track-page"
            color="primary"
            aria-label={text.compare.nextPage}
            disabled={props.busy || safePage >= pageCount - 1}
            onClick={() => setPage(safePage + 1)}
          >
            <ChevronRightRounded />
          </IconButton>
        </nav>
      ) : null}
      <hr className="card-divider" />
      <SourceLink brand={props.brand} kind="playlist" id={props.side.playlistId} />
    </div>
  );
}

function CompareCard(props: {
  group: CompareReview["groups"][number];
  choice: string | undefined;
  brand: LibraryBrand;
  busy: boolean;
  onChoose: (artistId: string, choice: string | "skip") => void;
}) {
  const saved = savedPlaylist(props.choice);
  const [selected, setSelected] = useState(saved);
  useEffect(() => {
    setSelected(saved);
  }, [saved]);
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
        <Box className="actions">
          <Button className="skip-action" variant="outlined" disabled={props.busy} onClick={() => props.onChoose(props.group.artistId, "skip")}>{text.actions.skipArtist}</Button>
          <Button
            className="compare-save"
            variant="contained"
            disabled={props.busy || !selected || selected === saved}
            onClick={() => props.onChoose(props.group.artistId, selected)}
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
  busy: boolean;
}) {
  const counts: Record<CompareFilter, number> = { ask: 0, ready: 0, skipped: 0 };
  for (const group of props.review.groups) counts[stateOf(props.review.choices[group.artistId])] += 1;
  const shown = props.review.groups.filter((group) => stateOf(props.review.choices[group.artistId]) === props.filter);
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
  return (
    <>
      {props.review.groups.length === 0 ? <Typography className="banner">{text.compare.nothingToMove}</Typography> : null}
      <ChoiceBar
        label={text.plan.filtersLabel}
        value={props.filter}
        onChange={props.onFilter}
        options={FILTERS.map((name) => ({ value: name, label: text.plan.filters[name], count: counts[name] }))}
      />
      <Box key={props.filter} className="track-list motion-screen">
        {shown.length === 0 ? <EmptyList /> : null}
        {visible.map((group) => (
          <div key={group.artistId} className={leaving === group.artistId ? "track-slot is-leaving" : "track-slot"}>
            <CompareCard
              group={group}
              choice={props.review.choices[group.artistId]}
              brand={props.brand}
              busy={props.busy || leaving !== null}
              onChoose={choose}
            />
          </div>
        ))}
      </Box>
      {pageCount > 1 ? (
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
