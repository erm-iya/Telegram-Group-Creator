#!/usr/bin/env node
import "dotenv/config";
import fs from "node:fs/promises";
import * as p from "@clack/prompts";
import { JobConfigSchema, parseCsvPeers, type JobConfig } from "./config.js";
import { runGroupCreator } from "./telegram.js";

function getArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 ? process.argv[idx + 1] : undefined;
}

async function loadConfigFromFlags(): Promise<JobConfig> {
  const configFile = getArg("--config");
  const dryRun = process.argv.includes("--dry-run");
  if (configFile) {
    const raw = JSON.parse(await fs.readFile(configFile, "utf8")) as Record<string, unknown>;
    return JobConfigSchema.parse({
      apiId: Number(process.env.TG_API_ID ?? raw.apiId),
      apiHash: String(process.env.TG_API_HASH ?? raw.apiHash ?? ""),
      ...raw,
      dryRun: dryRun || Boolean(raw.dryRun),
    });
  }

  p.intro("Telegram Group Creator v2");
  const apiId = Number(
    process.env.TG_API_ID ||
      requireString(await p.text({ message: "Telegram API ID:" })),
  );
  const apiHash =
    process.env.TG_API_HASH ||
    requireString(await p.password({ message: "Telegram API Hash:" }));
  const baseName = requireString(
    await p.text({ message: "Base group name:", placeholder: "Project Squad" }),
  );
  const count = Number(
    requireString(await p.text({ message: "Number of groups to create:", initialValue: "2" })),
  );
  const logPeer = requireString(
    await p.text({ message: "Log peer (@username or ID):", initialValue: "me" }),
  );
  const membersRaw = await p.text({
    message: "Members to invite (comma-separated, optional):",
    initialValue: "",
  });
  const messagesPerGroup = Number(
    requireString(
      await p.text({ message: "Warm-up messages per group (0-20):", initialValue: "5" }),
    ),
  );
  const betweenGroupsSec = Number(
    requireString(await p.text({ message: "Delay between groups (seconds):", initialValue: "5" })),
  );

  return JobConfigSchema.parse({
    apiId,
    apiHash,
    baseName,
    count,
    logPeer,
    members: p.isCancel(membersRaw) ? [] : parseCsvPeers(membersRaw),
    messagesPerGroup,
    delays: {
      betweenGroupsMs: Math.max(0, Math.round(betweenGroupsSec * 1000)),
      afterAddingMembersMs: 3000,
      betweenMessagesMs: 1500,
      jitterMs: 500,
    },
    dryRun,
  });
}

function requireString(value: string | symbol): string {
  if (p.isCancel(value)) {
    p.cancel("Operation cancelled.");
    process.exit(0);
  }
  return value.trim();
}

async function main(): Promise<void> {
  const sessionPath = process.env.TG_SESSION_FILE ?? "runtime/session.txt";
  const cfg = await loadConfigFromFlags();
  const created = await runGroupCreator(cfg, sessionPath);
  p.outro(`Done! Processed ${created.length} group(s). Log saved to ${cfg.outputLogFile}.`);
}

main().catch((err) => {
  p.log.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
