# Telegram-Group-Creator v2 (TypeScript)

A type-safe **TypeScript / Node.js** CLI (`GramJS` + `Zod` + `@clack/prompts`) for creating Telegram megagroups, inviting members, exporting invite links, logging results, and pacing warm-up messages with randomized jitter.

> The original Python script is preserved in [`legacy/Group_Creator.py`](legacy/Group_Creator.py).

## What Changed in v2

- Strict ESM TypeScript rewrite (`src/config.ts`, `src/words.ts`, `src/telegram.ts`, `src/cli.ts`).
- Zod-validated job configuration supporting both interactive prompts and `--config <job.json>`.
- `--dry-run` preview mode before creating any groups.
- Saved StringSession support via `TG_SESSION_FILE` + `.env`.
- `FloodWait` retry loop with jittered pacing delays.
- JSON creation log written to `runtime/created-groups.json`.
- Cleaned multilingual word list (fixed legacy typo and duplicate entry).
- Note: `telegram` (GramJS) works today; upstream recommends migrating to `teleproto` in a future major release.

## Setup & Usage

```bash
npm install
npm run build
cp .env.example .env

# Interactive mode
npm start

# Config-driven dry run
node dist/cli.js --config job.json --dry-run
```

## Example `job.json`

```json
{
  "baseName": "Project Squad",
  "count": 3,
  "logPeer": "me",
  "members": ["@alice", "@bob"],
  "messagesPerGroup": 5,
  "delays": {
    "betweenGroupsMs": 5000,
    "afterAddingMembersMs": 3000,
    "betweenMessagesMs": 1500,
    "jitterMs": 500
  }
}
```

## Development

```bash
npm run typecheck
npm run build
npm test
```

## License

MIT
