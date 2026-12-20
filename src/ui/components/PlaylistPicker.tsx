import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import CheckRounded from "@mui/icons-material/CheckRounded";
import GridViewRounded from "@mui/icons-material/GridViewRounded";
import FormatListBulletedRounded from "@mui/icons-material/FormatListBulletedRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import IconButton from "@mui/material/IconButton";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { LibraryBrand, PlaylistSummary } from "../../library/types";
import { LAYOUT_KEY } from "../../preferences/keys";
import { text } from "../../text";
import { drawCoverDisc } from "../waitFigures";
import { SourceLink } from "./Credit";
import { EmptyList } from "./EmptyList";
/** How many playlists are drawn at once. The rest stay off the page until asked for. */
export const PLAYLIST_PAGE_SIZE = 24;
type Layout = "list" | "grid";

function pageOf(playlists: PlaylistSummary[], id: string): number {
  const index = playlists.findIndex((playlist) => playlist.id === id);
  return index < 0 ? 0 : Math.floor(index / PLAYLIST_PAGE_SIZE);
}

function readLayout(storage: Storage): Layout {
  return storage.getItem(LAYOUT_KEY) === "grid" ? "grid" : "list";
}

function CheckMark() {
  return (
    <span className="list-check" aria-hidden="true">
      <CheckRounded />
    </span>
  );
}

function LikedCover() {
  const host = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const node = host.current;
    if (!node) return;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 120 120");
    svg.setAttribute("aria-hidden", "true");
    node.replaceChildren(svg);
    drawCoverDisc(svg);
  }, []);
  return <span ref={host} className="cover cover-liked" aria-hidden="true" />;
}

function Cover({ playlist }: { playlist: PlaylistSummary }) {
  return (
    <span className="cover-frame">
      {playlist.id === "saved-tracks" ? (
        <LikedCover />
      ) : playlist.imageUrl ? (
        <img className="cover" src={playlist.imageUrl} alt="" loading="lazy" />
      ) : (
        <span className="cover cover-empty" aria-hidden="true">
          {playlist.name.trim().charAt(0).toUpperCase()}
        </span>
      )}
    </span>
  );
}

export function PlaylistPicker(props: {
  playlists: PlaylistSummary[];
  brand: LibraryBrand;
  value: string;
  onChange: (id: string) => void;
  /** When the library quota is used up, nothing in the list can be chosen. */
  disabled?: boolean;
  /** Where the list or grid choice is remembered. Defaults to the browser's local storage. */
  storage?: Storage;
  /** Wrap the heading and list in the source card. The empty view stays outside that card. */
  frame?: boolean;
  /** Dim the source card when the library quota is used up. */
  blocked?: boolean;
  children?: ReactNode;
}) {
  const storage = props.storage ?? localStorage;
  const [query, setQuery] = useState("");
  const [layout, setLayout] = useState<Layout>(() => readLayout(storage));
  const [page, setPage] = useState(() => pageOf(props.playlists, props.value));
  const listRef = useRef<HTMLUListElement>(null);
  const firstPage = useRef(true);
  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle ? props.playlists.filter((playlist) => playlist.name.toLowerCase().includes(needle)) : props.playlists;
  }, [props.playlists, query]);
  const pageCount = Math.max(1, Math.ceil(shown.length / PLAYLIST_PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const visible = shown.slice(safePage * PLAYLIST_PAGE_SIZE, (safePage + 1) * PLAYLIST_PAGE_SIZE);
  useEffect(() => {
    if (firstPage.current) {
      firstPage.current = false;
      return;
    }
    listRef.current?.scrollIntoView?.({ block: "start" });
  }, [safePage]);
  function toggleLayout() {
    const next: Layout = layout === "grid" ? "list" : "grid";
    setLayout(next);
    try {
      storage.setItem(LAYOUT_KEY, next);
    } catch {
      // The choice still applies for this visit.
    }
  }
  const emptyMessage = shown.length === 0
    ? (props.playlists.length === 0 ? text.playlists.empty : text.playlists.noMatches)
    : null;
  const field = (
    <Box className="field">
      <TextField
        label={text.playlists.searchLabel}
        type="search"
        value={query}
        helperText={text.playlists.searchHint}
        disabled={props.disabled}
        fullWidth
        onChange={(event) => {
          setQuery(event.target.value);
          setPage(0);
        }}
      />
      <Box className="list-toolbar">
        <Typography variant="body2" color="text.secondary">{text.playlists.count(shown.length, props.playlists.length)}</Typography>
        <IconButton
          disabled={props.disabled}
          aria-label={layout === "grid" ? text.playlists.showAsList : text.playlists.showAsGrid}
          onClick={toggleLayout}
        >
          {layout === "grid" ? <FormatListBulletedRounded /> : <GridViewRounded />}
        </IconButton>
      </Box>
      {shown.length === 0 ? null : (
        <ul ref={listRef} className={layout === "grid" ? "list is-grid" : "list"} role="listbox" aria-label={text.playlists.sourceLabel}>
          {visible.map((playlist) => {
            const choose = () => {
              if (!props.disabled) props.onChange(playlist.id);
            };
            return (
              <li
                key={playlist.id}
                className="list-item"
                role="option"
                aria-selected={playlist.id === props.value}
                aria-disabled={props.disabled || undefined}
                tabIndex={props.disabled ? -1 : 0}
                onClick={choose}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    choose();
                  }
                }}
              >
                <Cover playlist={playlist} />
                <span className="list-main">
                  <span className="list-title" title={playlist.name}>{playlist.name}</span>
                  {playlist.trackCount !== null ? (
                    <span className="list-meta">{text.playlists.tracks(playlist.trackCount)}</span>
                  ) : null}
                </span>
                {playlist.id === props.value ? <CheckMark /> : null}
              </li>
            );
          })}
        </ul>
      )}
      {pageCount > 1 && shown.length > 0 ? (
        <nav className="pager" aria-label={text.playlists.pagesLabel}>
          <Button
            variant="outlined"
            disabled={props.disabled || safePage === 0}
            onClick={() => setPage(safePage - 1)}
          >
            {text.playlists.previousPage}
          </Button>
          <Typography variant="body2" color="text.secondary">{text.playlists.page(safePage + 1, pageCount)}</Typography>
          <Button
            variant="outlined"
            disabled={props.disabled || safePage >= pageCount - 1}
            onClick={() => setPage(safePage + 1)}
          >
            {text.playlists.nextPage}
          </Button>
        </nav>
      ) : null}
      {props.value ? <SourceLink brand={props.brand} kind="playlist" id={props.value} /> : null}
    </Box>
  );
  return (
    <>
      {props.frame ? (
        <Card className={props.blocked ? "is-blocked" : undefined}>
          <CardContent>
            <fieldset className="source-block" disabled={props.disabled}>
              {props.children}
              {field}
            </fieldset>
          </CardContent>
        </Card>
      ) : field}
      {emptyMessage ? <EmptyList message={emptyMessage} /> : null}
    </>
  );
}
