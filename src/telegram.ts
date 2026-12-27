import fs from "node:fs/promises";
import path from "node:path";
import * as p from "@clack/prompts";
import { Api, TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions/index.js";
import {
  buildGroupTitle,
  computeJitteredDelay,
  type JobConfig,
} from "./config.js";
import { pickRandomWords } from "./words.js";

export interface CreatedGroupRecord {
  title: string;
  id: string;
  inviteLink: string | null;
  createdAt: string;
  messagesSent: number;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function runGroupCreator(
  config: JobConfig,
  sessionPath: string,
): Promise<CreatedGroupRecord[]> {
  if (config.dryRun) {
    p.log.warn("Dry-run enabled: no Telegram groups will be created.");
    return Array.from({ length: config.count }, (_, idx) => ({
      title: buildGroupTitle(config.baseName, idx + 1),
      id: `dry-run-${idx + 1}`,
      inviteLink: null,
      createdAt: new Date().toISOString(),
      messagesSent: config.messagesPerGroup,
    }));
  }

  await fs.mkdir(path.dirname(sessionPath), { recursive: true });
  const savedSession = await fs.readFile(sessionPath, "utf8").catch(() => "");
  const client = new TelegramClient(
    new StringSession(savedSession.trim()),
    config.apiId,
    config.apiHash,
    { connectionRetries: 5 },
  );

  await client.start({
    phoneNumber: async () => requireText(await p.text({ message: "Phone number (+98...):" })),
    password: async () => requireText(await p.password({ message: "2FA password:" })),
    phoneCode: async () => requireText(await p.text({ message: "Telegram login code:" })),
    onError: (err) => p.log.error(String(err)),
  });

  await fs.writeFile(sessionPath, String(client.session.save()), "utf8");
  const logPeer = await client.getEntity(config.logPeer);

  const members: Api.TypeEntityLike[] = [];
  for (const id of config.members) {
    try {
      const entity = await client.getEntity(id);
      members.push(entity);
    } catch (err) {
      p.log.warn(`Skipping member '${id}': ${String(err)}`);
    }
  }

  const created: CreatedGroupRecord[] = [];
  try {
    for (let i = 1; i <= config.count; i++) {
      const title = buildGroupTitle(config.baseName, i);
      p.log.step(`Creating group ${i}/${config.count}: ${title}`);

      const res = await withFloodWaitRetry(() =>
        client.invoke(
          new Api.channels.CreateChannel({
            title,
            about: config.about,
            megagroup: true,
          }),
        ),
      );

      const chat = (res as Api.Updates).chats?.[0];
      if (!chat) {
        p.log.warn(`CreateChannel returned no chat entity for '${title}'.`);
        continue;
      }

      const entity = await client.getEntity(chat.id);
      try {
        await client.invoke(
          new Api.messages.EditChatDefaultBannedRights({
            peer: entity,
            bannedRights: new Api.ChatBannedRights({
              untilDate: 0,
              viewMessages: false,
            }),
          }),
        );
      } catch (err) {
        p.log.warn(`Could not adjust history visibility for '${title}': ${String(err)}`);
      }

      if (members.length > 0) {
        try {
          await withFloodWaitRetry(() =>
            client.invoke(
              new Api.channels.InviteToChannel({
                channel: entity,
                users: members,
              }),
            ),
          );
          await sleep(
            computeJitteredDelay(config.delays.afterAddingMembersMs, config.delays.jitterMs),
          );
        } catch (err) {
          p.log.warn(`Member invite warning for '${title}': ${String(err)}`);
        }
      }

      let inviteLink: string | null = null;
      try {
        const exported = await client.invoke(
          new Api.messages.ExportChatInvite({ peer: entity }),
        );
        if ("link" in exported && typeof exported.link === "string") {
          inviteLink = exported.link;
        }
      } catch (err) {
        p.log.warn(`Could not export invite link for '${title}': ${String(err)}`);
      }

      const record: CreatedGroupRecord = {
        title,
        id: chat.id.toString(),
        inviteLink,
        createdAt: new Date().toISOString(),
        messagesSent: 0,
      };
      created.push(record);

      await client.sendMessage(logPeer, {
        message: [
          `New Group Created`,
          `Name: ${record.title}`,
          `ID: ${record.id}`,
          `Invite: ${record.inviteLink ?? "unavailable"}`,
          `Created: ${record.createdAt}`,
        ].join("\n"),
      });

      if (i < config.count) {
        await sleep(computeJitteredDelay(config.delays.betweenGroupsMs, config.delays.jitterMs));
      }
    }

    for (const record of created) {
      if (config.messagesPerGroup <= 0) break;
      const entity = await client.getEntity(BigInt(record.id).toString());
      const words = pickRandomWords(config.messagesPerGroup);
      for (const word of words) {
        await withFloodWaitRetry(() => client.sendMessage(entity, { message: word }));
        record.messagesSent += 1;
        await sleep(computeJitteredDelay(config.delays.betweenMessagesMs, config.delays.jitterMs));
      }
    }
  } finally {
    await client.disconnect();
  }

  await fs.mkdir(path.dirname(config.outputLogFile), { recursive: true });
  await fs.writeFile(config.outputLogFile, JSON.stringify(created, null, 2), "utf8");
  return created;
}

async function withFloodWaitRetry<T>(fn: () => Promise<T>, maxRetries = 4): Promise<T> {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      const seconds = extractFloodWaitSeconds(err);
      if (seconds !== null && attempt < maxRetries) {
        p.log.warn(`FloodWait (${attempt}/${maxRetries}): waiting ${seconds + 1}s...`);
        await sleep((seconds + 1) * 1000);
        continue;
      }
      throw err;
    }
  }
  throw new Error("Exhausted FloodWait retries.");
}

function extractFloodWaitSeconds(err: unknown): number | null {
  if (typeof err === "object" && err !== null && "seconds" in err) {
    const secs = Number((err as { seconds: unknown }).seconds);
    return Number.isFinite(secs) && secs > 0 ? secs : null;
  }
  return null;
}

function requireText(value: string | symbol): string {
  if (p.isCancel(value)) {
    p.cancel("Operation cancelled.");
    process.exit(0);
  }
  return value.trim();
}
