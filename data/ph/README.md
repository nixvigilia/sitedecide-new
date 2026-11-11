# Philippine reference data (`data/ph`)

| Path | Purpose |
| --- | --- |
| `psgc/Q3_2026/` | PSA PSGC JSON staging for `pnpm db:seed:ph` |
| `psa/` | FIES and OWS CSV/JSON for `pnpm db:seed:labor` |
| `ph-barangays.json` | Barangay centroids for `pnpm seed:ph:coordinates` |

The whole `data/` tree is **gitignored** (README files stay in git). Restore from Cloudflare R2 (see `.env`).

## R2 backup (tar.gz)

Default backup is a single object **`ph-data.tar.gz`** — fast upload, pull, and hook runs.

```bash
pnpm ph:data:push    # upload archive
pnpm ph:data:pull    # restore into data/
```

Pre-commit and pre-push call the same archive upload when `data/ph` changed (`SKIP_PH_R2_BACKUP=1` to skip once; `PH_R2_AUTO_BACKUP=0` to disable).

Git: only `data/**/README.md` is tracked; do not `git add .` if it feels slow — use `git add -u` and path-specific adds. Optional: `git config core.untrackedCache true` speeds up status on Windows.

`pnpm db:seed:ph` pulls the archive automatically when staging is missing.

### Optional: loose files (slow)

Only if you need objects under `ph/` in the R2 UI:

```bash
pnpm ph:data:publish      # archive + per-file sync
pnpm ph:data:sync-push    # files only
```

Or set `PH_R2_SYNC_FILES=1` on a one-off `ph:data:push`.

See also `psgc/Q3_2026/README.md`.
