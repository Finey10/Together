import { z } from "zod";

export const MessageInputSchema = z.object({
  text: z.string().trim().min(1).max(1000),
}).strict();

export const MessageQuerySchema = z.object({
  since: z.string().datetime({ offset: true }).transform(value => new Date(value).toISOString()).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(50),
}).strict();

export const MessageIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);

export const MessageSchema = z.object({
  id: MessageIdSchema,
  squad_id: z.string(),
  user_id: z.string(),
  display_name: z.string(),
  text: z.string().max(1000),
  created_at: z.string().datetime(),
  deleted: z.boolean(),
});

export type SquadMessage = z.infer<typeof MessageSchema>;

export const DiscordInviteSchema = z.string().trim().max(512).url().refine(value => {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
    return (url.hostname === "discord.gg" && /^\/[\w-]+\/?$/.test(url.pathname)) ||
      (url.hostname === "discord.com" && /^\/invite\/[\w-]+\/?$/.test(url.pathname));
  } catch {
    return false;
  }
}, "Use an HTTPS invite from discord.gg or discord.com/invite.");

export const DiscordUpdateSchema = z.object({
  discordInviteLink: DiscordInviteSchema.nullable(),
}).strict();

export const MessagePageSchema = z.object({
  messages: z.array(MessageSchema),
  cursor: z.string().datetime().nullable(),
  hasMore: z.boolean(),
  discordInviteLink: DiscordInviteSchema.nullable(),
});
