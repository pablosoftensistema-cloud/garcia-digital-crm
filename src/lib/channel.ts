export const CHANNELS = ["status","google","grupo","instagram","qr","cartao"] as const;
export type Channel = typeof CHANNELS[number];
export function parseChannel(v?: string | null): Channel | null {
  return CHANNELS.includes(v as Channel) ? (v as Channel) : null;
}
export function withChannel(path: string, channel: Channel | null) {
  return channel ? `${path}${path.includes("?") ? "&" : "?"}o=${channel}` : path;
}
