import { useEffect, useMemo, useRef, useState } from "react";
import { Bot, BotOff, MessageCircle, Trash2, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { ChatLocationMap } from "../components/ChatLocationMap";
import { Button } from "../components/ui/button";
import { ConfirmDialog, DataState, EmptyState, PageHeader } from "../components/PageParts";
import { StatusBadge } from "../components/StatusBadge";
import { cn } from "../components/ui/utils";
import {
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  errMsg,
  formatDate,
  getAuthSession,
  INBOX_MESSAGE_EVENT,
  isSalonTenant,
  unwrapList,
  useAsync,
  type Conversation,
  type InboxRealtimePayload,
  type Message,
} from "@/app/utils";

function customerLabel(c?: Conversation["customer"] | null) {
  if (!c) return "Customer";
  if (c.displayName?.trim()) return c.displayName.trim();
  if (c.phone && !c.phone.includes("@")) return c.phone;
  return "Customer";
}

function initials(name: string) {
  const parts = name.split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

function locationFromMessage(m: Message): {
  latitude: number;
  longitude: number;
  name?: string | null;
  address?: string | null;
} | null {
  const loc = m.metadata?.location;
  if (loc && typeof loc.latitude === "number" && typeof loc.longitude === "number") {
    return { ...loc, latitude: loc.latitude, longitude: loc.longitude };
  }
  // Fallback: parse "📍 Location (24.87305, 67.16752)" from stored text
  const text = (m.body ?? m.text)?.trim() ?? "";
  const match = text.match(/\((-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)\)/);
  if ((m.type === "location" || text.includes("📍")) && match) {
    const latitude = Number(match[1]);
    const longitude = Number(match[2]);
    if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
      return { latitude, longitude, name: null, address: null };
    }
  }
  return null;
}

function messageBody(m: Message) {
  const loc = locationFromMessage(m);
  if (loc) return null;
  const text = (m.body ?? m.text)?.trim();
  if (text) return text;
  if (m.type === "location") return "📍 Location shared";
  return `[${m.type ?? "media"}]`;
}

export default function Inbox() {
  const list = useAsync(async () => unwrapList<Conversation>(await apiGet("/tenant/conversations")));
  const [activeId, setActiveId] = useState("");
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    const onMessage = () => {
      void list.reload({ silent: true });
    };
    window.addEventListener(INBOX_MESSAGE_EVENT, onMessage);
    return () => window.removeEventListener(INBOX_MESSAGE_EVENT, onMessage);
  }, [list.reload]);

  const clearInbox = async () => {
    setClearing(true);
    try {
      const result = await apiPost<{ deleted: number }>("/tenant/conversations/clear", {});
      toast.success(result.deleted ? `Cleared ${result.deleted} chat(s)` : "Inbox already empty");
      setActiveId("");
      setClearOpen(false);
      await list.reload();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setClearing(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Inbox"
        actions={
          <Button
            variant="outline"
            size="sm"
            disabled={!list.data?.length || clearing}
            onClick={() => setClearOpen(true)}
          >
            <Trash2 /> Clear inbox
          </Button>
        }
      >
        {isSalonTenant()
          ? "WhatsApp chats for bookings and handovers."
          : "WhatsApp chats for live orders and handovers."}
      </PageHeader>

      <div className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm">
        <div className="grid min-h-[calc(100vh-12rem)] lg:grid-cols-[20rem_1fr]">
          <aside className="border-b border-border/70 lg:border-r lg:border-b-0">
            <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
              <div>
                <p className="text-sm font-semibold">Chats</p>
                <p className="text-xs text-muted-foreground">{list.data?.length ?? 0} open</p>
              </div>
            </div>
            <div className="max-h-[calc(100vh-15rem)] overflow-y-auto">
              <DataState
                loading={list.loading}
                error={list.error}
                empty={!list.data?.length}
                emptyMessage="No chats yet."
                onRetry={list.reload}
              >
                <ul>
                  {list.data?.map((c) => {
                    const name = customerLabel(c.customer);
                    const active = activeId === c.id;
                    return (
                      <li key={c.id}>
                        <button
                          onClick={() => setActiveId(c.id)}
                          className={cn(
                            "flex w-full items-start gap-3 border-b border-border/40 px-4 py-3.5 text-left transition-colors",
                            active ? "bg-foreground text-background" : "hover:bg-muted/60",
                          )}
                        >
                          <span
                            className={cn(
                              "mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                              active ? "bg-background/15 text-background" : "bg-muted text-foreground",
                            )}
                          >
                            {initials(name)}
                          </span>
                          <span className="min-w-0 flex-1 space-y-1">
                            <span className="flex items-center justify-between gap-2">
                              <span className="truncate text-sm font-medium">{name}</span>
                              <span
                                className={cn(
                                  "shrink-0 text-[10px]",
                                  active ? "text-background/60" : "text-muted-foreground",
                                )}
                              >
                                {formatDate(c.lastInboundAt ?? c.updatedAt)}
                              </span>
                            </span>
                            <span className="flex items-center gap-2">
                              <StatusBadge status={c.state} />
                              {c.botPaused && (
                                <BotOff
                                  className={cn(
                                    "size-3.5",
                                    active ? "text-background/70" : "text-muted-foreground",
                                  )}
                                />
                              )}
                            </span>
                            {c.customer?.phone && !c.customer.phone.includes("@") && (
                              <span
                                className={cn(
                                  "block truncate text-xs",
                                  active ? "text-background/65" : "text-muted-foreground",
                                )}
                              >
                                {c.customer.phone}
                              </span>
                            )}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </DataState>
            </div>
          </aside>

          <section className="min-h-[28rem] bg-[radial-gradient(circle_at_top_left,rgba(10,10,10,0.04),transparent_40%),linear-gradient(180deg,#fafafa,#f3f3f3)]">
            {activeId ? (
              <Thread
                id={activeId}
                onChanged={list.reload}
                onDeleted={() => {
                  setActiveId("");
                  void list.reload();
                }}
              />
            ) : (
              <div className="flex h-full min-h-[28rem] flex-col items-center justify-center gap-3 px-6 text-center text-muted-foreground">
                <div className="flex size-14 items-center justify-center rounded-2xl bg-white shadow-sm">
                  <MessageCircle className="size-6" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">Select a chat</p>
                  <p className="mt-1 text-xs">Open a conversation to reply, pause the bot, or take over.</p>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        title="Clear entire inbox?"
        confirmLabel={clearing ? "Clearing…" : "Clear all"}
        onConfirm={() => {
          if (!clearing) void clearInbox();
        }}
      />
    </>
  );
}

function Thread({
  id,
  onChanged,
  onDeleted,
}: {
  id: string;
  onChanged: () => void;
  onDeleted: () => void;
}) {
  const { data, loading, error, reload } = useAsync(() => apiGet<Conversation>(`/tenant/conversations/${id}`), [id]);
  const [busy, setBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const me = getAuthSession()?.user;
  const name = useMemo(() => customerLabel(data?.customer), [data?.customer]);
  const messageCount = data?.messages?.length ?? 0;

  useEffect(() => {
    const onMessage = (event: Event) => {
      const payload = (event as CustomEvent<InboxRealtimePayload>).detail;
      if (payload?.conversationId === id) void reload({ silent: true });
    };
    window.addEventListener(INBOX_MESSAGE_EVENT, onMessage);
    return () => window.removeEventListener(INBOX_MESSAGE_EVENT, onMessage);
  }, [id, reload]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || loading) return;
    const snap = () => {
      el.scrollTop = el.scrollHeight;
    };
    snap();
    const frame = requestAnimationFrame(snap);
    const timer = window.setTimeout(snap, 120);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [id, loading, messageCount]);

  const patch = async (body: Record<string, unknown>) => {
    setBusy(true);
    try {
      await apiPatch(`/tenant/conversations/${id}`, body);
      toast.success("Updated");
      await reload();
      onChanged();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const removeChat = async () => {
    setBusy(true);
    try {
      await apiDelete(`/tenant/conversations/${id}`);
      toast.success("Chat deleted");
      setDeleteOpen(false);
      onDeleted();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <DataState loading={loading} error={error} empty={!data} emptyMessage="Not found." onRetry={reload}>
      {data && (
        <div className="flex h-full max-h-[calc(100vh-12rem)] flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 bg-white/90 px-4 py-3 backdrop-blur">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-foreground text-xs font-semibold text-background">
                {initials(name)}
              </span>
              <div className="min-w-0">
                <p className="truncate font-medium">{name}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <StatusBadge status={data.state} />
                  {data.customer?.phone && !data.customer.phone.includes("@") && (
                    <span className="text-xs text-muted-foreground">{data.customer.phone}</span>
                  )}
                  {data.humanOwner?.fullName && (
                    <span className="text-xs text-muted-foreground">Owner: {data.humanOwner.fullName}</span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" disabled={busy} onClick={() => patch({ botPaused: !data.botPaused })}>
                {data.botPaused ? <Bot /> : <BotOff />}
                {data.botPaused ? "Resume bot" : "Pause bot"}
              </Button>
              {me && data.humanOwner?.id !== me.id && (
                <Button size="sm" disabled={busy} onClick={() => patch({ humanOwnerId: me.id, botPaused: true })}>
                  <UserCheck /> Take over
                </Button>
              )}
              <Button variant="outline" size="sm" disabled={busy} onClick={() => setDeleteOpen(true)}>
                <Trash2 /> Delete
              </Button>
            </div>
          </div>

          <div ref={scrollerRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-5">
            {data.messages?.length ? (
              data.messages.map((m) => {
                const out = m.direction === "OUTBOUND";
                const loc = locationFromMessage(m);
                const body = messageBody(m);
                return (
                  <div key={m.id} className={cn("flex", out ? "justify-end" : "justify-start")}>
                    <div
                      className={cn(
                        "max-w-[min(78%,28rem)] overflow-hidden rounded-2xl text-sm shadow-sm",
                        loc ? "p-1.5" : "px-3.5 py-2.5",
                        out
                          ? "rounded-br-md bg-foreground text-background"
                          : "rounded-bl-md border border-border/50 bg-white text-foreground",
                      )}
                    >
                      {loc ? (
                        <ChatLocationMap
                          latitude={loc.latitude}
                          longitude={loc.longitude}
                          name={loc.name}
                          address={loc.address}
                          className={cn(
                            "w-[min(100%,16.5rem)]",
                            out && "[&_a]:text-slate-600",
                          )}
                        />
                      ) : m.mediaUrl && (m.type === "image" || m.metadata?.paymentProof) ? (
                        <a href={m.mediaUrl} target="_blank" rel="noreferrer" className="block">
                          <img
                            src={m.mediaUrl}
                            alt={body || "Image"}
                            className="max-h-56 w-full rounded-xl object-contain"
                          />
                          {body ? (
                            <p className={cn("mt-1.5 px-1 text-xs", out ? "text-background/80" : "text-muted-foreground")}>
                              {body}
                            </p>
                          ) : null}
                        </a>
                      ) : (
                        <p className="whitespace-pre-wrap leading-relaxed">{body}</p>
                      )}
                      <p
                        className={cn(
                          "mt-1.5 text-[10px]",
                          loc ? "px-1.5 pb-0.5" : "",
                          out ? "text-background/55" : "text-muted-foreground",
                        )}
                      >
                        {formatDate(m.createdAt)}
                      </p>
                    </div>
                  </div>
                );
              })
            ) : (
              <EmptyState message="No messages." />
            )}
          </div>

          <ConfirmDialog
            open={deleteOpen}
            onOpenChange={setDeleteOpen}
            title="Delete this chat?"
            confirmLabel={busy ? "Deleting…" : "Delete"}
            onConfirm={() => {
              if (!busy) void removeChat();
            }}
          />
        </div>
      )}
    </DataState>
  );
}
