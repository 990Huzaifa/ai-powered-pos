import Pusher, { type Channel, type ChannelAuthorizationHandler } from "pusher-js";
import { PUSHER_CLUSTER, PUSHER_KEY } from "./constants";
import { buildApiUrl } from "./helper";
import { getAuthToken } from "./auth";

export type InboxRealtimePayload = {
  conversationId: string;
  messageId: string;
  direction: "INBOUND" | "OUTBOUND" | string;
  type: string;
  preview: string;
  customerName: string;
  branchId: string | null;
  createdAt: string;
};

export const INBOX_MESSAGE_EVENT = "pos-inbox-message";

let pusherClient: Pusher | null = null;
let subscribedChannelName = "";

export const getInboxChannelName = (tenantId: string) => `private-tenant-${tenantId}-inbox`;

const createChannelAuthorizationHandler = (): ChannelAuthorizationHandler => {
  return async ({ socketId, channelName }, callback) => {
    try {
      const token = getAuthToken();
      const response = await fetch(buildApiUrl("tenant/pusher/auth"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          socket_id: socketId,
          channel_name: channelName,
        }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          (data && typeof data === "object" && "message" in data && String((data as { message?: unknown }).message)) ||
            "Pusher channel authorization failed.",
        );
      }

      callback(null, data);
    } catch (error) {
      callback(error instanceof Error ? error : new Error("Pusher channel authorization failed."), null);
    }
  };
};

export const getInboxPusherClient = () => {
  if (typeof window === "undefined" || !PUSHER_KEY) {
    return null;
  }

  if (pusherClient) {
    return pusherClient;
  }

  Pusher.logToConsole = import.meta.env.DEV;

  pusherClient = new Pusher(PUSHER_KEY, {
    cluster: PUSHER_CLUSTER,
    forceTLS: true,
    channelAuthorization: {
      customHandler: createChannelAuthorizationHandler(),
    },
  });

  pusherClient.connect();
  return pusherClient;
};

export const connectInboxChannel = (tenantId?: string): Channel | null => {
  if (!tenantId) return null;

  const client = getInboxPusherClient();
  if (!client) return null;

  const channelName = getInboxChannelName(tenantId);

  if (subscribedChannelName && subscribedChannelName !== channelName) {
    client.unsubscribe(subscribedChannelName);
  }

  subscribedChannelName = channelName;
  return client.subscribe(channelName);
};

export const disconnectInboxPusher = () => {
  if (!pusherClient) {
    subscribedChannelName = "";
    return;
  }

  if (subscribedChannelName) {
    pusherClient.unsubscribe(subscribedChannelName);
  }

  pusherClient.disconnect();
  pusherClient = null;
  subscribedChannelName = "";
};
