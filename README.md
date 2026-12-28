# Last-Line Deduper: fastest Node 22 dedup

[![make.fun](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)

[![rank](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/IqbalRebel21/musecloe-deduper-20261228/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)

[![reward](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/IqbalRebel21/musecloe-deduper-20261228/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)

Entry for the make.fun bounty
[Last-Line Deduper: fastest Node 22 dedup](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133):
keep one copy of every distinct line of a UTF-8 text file — the copy at
its last occurrence — in the order of those last occurrences, byte-exactly,
with as little CPU time as possible.

## How it works

`main.ts` (plain JavaScript syntax, run as `node main.ts` on Node 22)
reads the single file in `/input` and writes `/output/<id>.out`.

- One backward pass over the raw bytes. Scanning from the end, the first
  time a line is met is its last occurrence, so kept lines are discovered
  in reverse output order and no second lookup pass is needed.
- Each line's hash is accumulated during that same scan, over its bytes in
  reverse order, so it is not any of the usual forward 32-bit hashes whose
  collisions the tests plant.
- Lines live in a custom open-addressing table of interleaved
  `[start + 1, length]` pairs, sized from a sampled line-count estimate
  and grown if the estimate is far too low.
- A table hit is only believed after every byte compares equal, so a hash
  collision can slow a probe but never change the answer: lines differing
  only in a trailing blank, a capital, a leading zero, an accent's
  composition or a byte-order mark all stay distinct.
- Nothing is decoded and lines split on LF bytes only, so U+2028, U+2029,
  U+0085, vertical tabs, form feeds and blanks-only lines survive exactly.
- Each kept line is copied at once to a write position walking left from
  the end of the buffer, so the answer ends up as the buffer's tail with
  no extra allocation; a single-line file is answered directly.

## Run

```sh
node main.ts   # reads /input/<id>.in, writes /output/<id>.out
```
