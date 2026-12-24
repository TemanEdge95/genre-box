import { useEffect, useState } from "react";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import type { CompareTrack } from "../../compare/find";
import { SymbolIcon } from "./SymbolIcon";

const PAGE_SIZE = 5;

export function HeldTracks(props: {
  tracks: readonly CompareTrack[];
  heading: string;
  previousLabel: string;
  nextLabel: string;
  pageLabel: (page: number, pages: number) => string;
  pagesAria: string;
  busy?: boolean;
}) {
  const [page, setPage] = useState(0);
  const pageCount = Math.max(1, Math.ceil(props.tracks.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const visible = props.tracks.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);
  useEffect(() => {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);
  if (props.tracks.length === 0) return null;
  return (
    <div className="held-tracks">
      <Typography variant="body2" color="text.secondary">{props.heading}</Typography>
      <ul className="compare-tracks">
        {visible.map((track) => (
          <li key={track.id}>{track.name}</li>
        ))}
      </ul>
      {pageCount > 1 ? (
        <nav className="pager compare-track-pager" aria-label={props.pagesAria}>
          <IconButton
            className="compare-track-page"
            color="primary"
            aria-label={props.previousLabel}
            disabled={props.busy || safePage === 0}
            onClick={() => setPage(safePage - 1)}
          >
            <SymbolIcon name="chevron_left" />
          </IconButton>
          <Typography variant="body2" color="text.secondary">{props.pageLabel(safePage + 1, pageCount)}</Typography>
          <IconButton
            className="compare-track-page"
            color="primary"
            aria-label={props.nextLabel}
            disabled={props.busy || safePage >= pageCount - 1}
            onClick={() => setPage(safePage + 1)}
          >
            <SymbolIcon name="chevron_right" />
          </IconButton>
        </nav>
      ) : null}
    </div>
  );
}
