export interface ParsedVideoUrl {
  valid: boolean;
  kind: 'youtube' | 'url';
  platform: string;
  normalizedUrl: string;
  youtubeId?: string;
  thumbnailUrl?: string;
  isDirectMedia: boolean;
}

const YOUTUBE_REGEX =
  /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/;

export function parseVideoUrl(raw: string): ParsedVideoUrl {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, kind: 'url', platform: 'Unknown', normalizedUrl: '', isDirectMedia: false };
  }

  let withProtocol = trimmed;
  if (!/^https?:\/\//i.test(withProtocol)) {
    withProtocol = `https://${withProtocol}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(withProtocol);
  } catch {
    return { valid: false, kind: 'url', platform: 'Unknown', normalizedUrl: trimmed, isDirectMedia: false };
  }

  const ytMatch = withProtocol.match(YOUTUBE_REGEX);
  if (ytMatch && ytMatch[1]) {
    const id = ytMatch[1];
    return {
      valid: true,
      kind: 'youtube',
      platform: withProtocol.includes('/shorts/') ? 'YouTube Shorts' : 'YouTube',
      normalizedUrl: parsed.href,
      youtubeId: id,
      isDirectMedia: false,
    };
  }

  const host = parsed.hostname.toLowerCase();
  const pathLower = parsed.pathname.toLowerCase();
  const isDirectMedia = /\.(mp4|webm|mov|m4v|ogv|ogg)(\?.*)?$/i.test(pathLower + parsed.search);

  let platform = 'Web Video';
  if (host.includes('vimeo.com')) platform = 'Vimeo';
  else if (host.includes('tiktok.com')) platform = 'TikTok';
  else if (host.includes('instagram.com')) platform = 'Instagram';
  else if (host.includes('twitch.tv')) platform = 'Twitch';
  else if (host.includes('twitter.com') || host.includes('x.com')) platform = 'X / Twitter';
  else if (host.includes('loom.com')) platform = 'Loom';
  else if (host.includes('drive.google.com')) platform = 'Google Drive';
  else if (isDirectMedia) platform = 'Direct MP4/WebM';

  return {
    valid: true,
    kind: 'url',
    platform,
    normalizedUrl: parsed.href,
    isDirectMedia,
  };
}

// Frontend never calls youtube.com directly — metadata is fetched only by the yt-dlp/FFmpeg backend server.
export async function fetchYouTubeMeta(_url: string): Promise<{
  title?: string;
  author?: string;
  thumbnailUrl?: string;
}> {
  return {};
}
