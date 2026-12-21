import { useState } from "react";
import { SymbolIcon } from "./SymbolIcon";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { readExcludedTags, writeExcludedTags } from "../../compare/excluded";
import { normalizeTag, type Tag } from "../../tags/normalize";
import { text } from "../../text";
import { EmptyList } from "./EmptyList";
import { TagChip } from "./TagChip";

export function ExcludedTags(props: { storage?: Storage; disabled?: boolean; hideHeading?: boolean }) {
  const storage = props.storage ?? localStorage;
  const [tags, setTags] = useState<Tag[]>(() => readExcludedTags(storage));
  const [custom, setCustom] = useState("");

  function update(next: Tag[]) {
    writeExcludedTags(storage, next);
    setTags(next);
  }

  function add() {
    const tag = normalizeTag(custom);
    setCustom("");
    if (!tag || tags.includes(tag)) return;
    update([...tags, tag]);
  }

  return (
    <>
      <Card>
        <CardContent>
          <div className="source-block">
            {props.hideHeading ? null : (
              <div className="copy-block">
                <Typography variant="h5" component="h2">{text.excluded.title}</Typography>
                <Typography variant="body2" color="text.secondary">{text.excluded.hint}</Typography>
              </div>
            )}
            {tags.length > 0 ? (
              <Box className="chips">
                {tags.map((tag) => (
                  <TagChip
                    key={tag}
                    tag={tag}
                    disabled={props.disabled}
                    removeLabel={text.excluded.removeTag(tag)}
                    onRemove={() => update(tags.filter((item) => item !== tag))}
                  />
                ))}
              </Box>
            ) : null}
            <Box className="add-tag is-inline">
              <TextField
                label={text.plan.addTagLabel}
                value={custom}
                placeholder={text.plan.addTagPlaceholder}
                helperText={text.plan.addTagHint}
                disabled={props.disabled}
                fullWidth
                onChange={(event) => setCustom(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    add();
                  }
                }}
              />
              <Button variant="outlined" disabled={props.disabled} startIcon={<SymbolIcon name="add" />} onClick={add}>{text.actions.add}</Button>
            </Box>
          </div>
        </CardContent>
      </Card>
      {tags.length === 0 ? <EmptyList message={text.excluded.empty} /> : null}
    </>
  );
}
