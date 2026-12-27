import { z } from "zod";

export const JobConfigSchema = z.object({
  apiId: z.number().int().positive(),
  apiHash: z.string().min(8),
  baseName: z.string().trim().min(1).max(100),
  about: z.string().max(255).default("Group created with telegram-group-creator."),
  count: z.number().int().min(1).max(50),
  logPeer: z.string().trim().min(1),
  members: z.array(z.string().trim().min(1)).default([]),
  messagesPerGroup: z.number().int().min(0).max(20).default(10),
  delays: z
    .object({
      betweenGroupsMs: z.number().int().min(0).default(5000),
      afterAddingMembersMs: z.number().int().min(0).default(3000),
      betweenMessagesMs: z.number().int().min(0).default(1500),
      jitterMs: z.number().int().min(0).default(500),
    })
    .default({}),
  dryRun: z.boolean().default(false),
  outputLogFile: z.string().default("runtime/created-groups.json"),
});

export type JobConfig = z.infer<typeof JobConfigSchema>;

export function parseCsvPeers(raw: string): string[] {
  const seen = new Set<string>();
  const peers: string[] = [];
  for (const part of raw.split(",")) {
    const cleaned = part.trim();
    if (cleaned && !seen.has(cleaned)) {
      seen.add(cleaned);
      peers.push(cleaned);
    }
  }
  return peers;
}

export function buildGroupTitle(baseName: string, index: number): string {
  return `${baseName.trim()} ${index}`;
}

export function computeJitteredDelay(
  baseMs: number,
  jitterMs: number,
  randomValue = Math.random(),
): number {
  if (baseMs <= 0 && jitterMs <= 0) return 0;
  const clamped = Math.min(1, Math.max(0, randomValue));
  return Math.max(0, Math.round(baseMs + clamped * jitterMs));
}
