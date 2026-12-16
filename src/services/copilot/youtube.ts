import { z } from "zod";
import { VideoIdSchema } from "@/ai/schemas/copilot";

export interface VideoCandidate {
  id: string;
  title: string;
  channel: string;
  duration: string;
  description: string;
  thumbnail: string;
  views: number;
}

export interface YouTubeClient {
  search(query: string, language: string | undefined, signal: AbortSignal): Promise<string[]>;
  videos(ids: string[], signal: AbortSignal): Promise<VideoCandidate[]>;
}

export class YouTubeQuotaError extends Error {}

const VideoSchema = z.object({
  id: VideoIdSchema,
  snippet: z.object({
    title: z.string().trim().min(1),
    channelTitle: z.string().trim().min(1),
    description: z.string().optional(),
    thumbnails: z.record(z.object({ url: z.string() })),
  }),
  contentDetails: z.object({ duration: z.string() }),
  statistics: z.object({ viewCount: z.string().optional() }).optional(),
});

function formatDuration(value: string) {
  const match = /^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(value);
  if (!match) return null;
  const hours = Number(match[1] ?? 0) * 24 + Number(match[2] ?? 0);
  const minutes = Number(match[3] ?? 0);
  const seconds = Number(match[4] ?? 0);
  if (!hours && !minutes && !seconds) return null;
  const pad = (n: number) => String(n).padStart(2, "0");
  return (hours ? hours + ":" + pad(minutes) : minutes) + ":" + pad(seconds);
}

export function youtubeClient(key: string): YouTubeClient {
  async function list(method: "search" | "videos", params: Record<string, string>, signal: AbortSignal) {
    const url = new URL("https://youtube.googleapis.com/youtube/v3/" + method);
    url.search = new URLSearchParams(params).toString();
    const response = await fetch(url, {
      signal, cache: "no-store", headers: { "X-Goog-Api-Key": key },
    });
    const data = await response.json();
    if (!response.ok) {
      const reasons: unknown[] = data?.error?.errors ?? [];
      const quota = reasons.some(e => e && typeof e === "object" && "reason" in e &&
        (e.reason === "quotaExceeded" || e.reason === "dailyLimitExceeded"));
      if (quota || data?.error?.status === "RESOURCE_EXHAUSTED") throw new YouTubeQuotaError();
      throw new Error("YouTube request failed");
    }
    return z.array(z.unknown()).parse(data.items ?? []);
  }

  return {
    async search(query, language, signal) {
      const items = await list("search", {
        part: "snippet", type: "video", q: query, maxResults: "8", order: "relevance",
        ...(language ? { relevanceLanguage: language } : {}),
        fields: "items(id/videoId)",
      }, signal);
      const schema = z.object({ id: z.object({ videoId: VideoIdSchema }) });
      return [...new Set(items.flatMap(item => {
        const result = schema.safeParse(item);
        return result.success ? [result.data.id.videoId] : [];
      }))];
    },
    async videos(ids, signal) {
      const items = await list("videos", {
        part: "snippet,contentDetails,statistics", id: ids.join(","),
        fields: "items(id,snippet(title,channelTitle,description,thumbnails),contentDetails/duration,statistics/viewCount)",
      }, signal);
      return items.flatMap(item => {
        const video = VideoSchema.safeParse(item);
        if (!video.success) return [];
        const { id, snippet, contentDetails, statistics } = video.data;
        const duration = formatDuration(contentDetails.duration);
        const images = snippet.thumbnails;
        const thumbnail = [images.medium, images.high, images.default]
          .find(image => image?.url.startsWith("https://i.ytimg.com/vi/" + id + "/"))?.url;
        if (!duration || !thumbnail) return [];
        return [{
          id, title: snippet.title, channel: snippet.channelTitle, thumbnail, duration,
          description: snippet.description?.slice(0, 240) ?? "",
          views: Number(statistics?.viewCount) || 0,
        }];
      });
    },
  };
}
