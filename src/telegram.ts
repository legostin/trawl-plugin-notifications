import type { Channel } from "./model";
import type { TrawlHost } from "./trawl";

/** Send `text` to a Telegram channel via the Bot API (token from core secrets). */
export async function sendTelegram(
  host: TrawlHost,
  channel: Channel,
  text: string,
): Promise<{ ok: boolean; error?: string }> {
  const token = await host.secrets.get(channel.tokenSecretName);
  if (!token) return { ok: false, error: `secret "${channel.tokenSecretName}" not found` };
  try {
    const res = await host.http.send(
      {
        method: "POST",
        url: `https://api.telegram.org/bot${token}/sendMessage`,
        headers: [["content-type", "application/json"]],
        body: JSON.stringify({ chat_id: channel.chatId, text }),
      },
      false,
    );
    if (res.error || res.status !== 200) {
      return { ok: false, error: `telegram: HTTP ${res.status} ${res.error ?? res.body}`.trim() };
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}
