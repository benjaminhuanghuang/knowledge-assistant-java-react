import {
  BookOpen,
  CircleHelp,
  MessageSquareText,
  Plus,
  Sparkles,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import type { Conversation } from "@/types/chat";

export function SidebarContent({
  activeView,
  conversations,
  activeConversationId,
  onNewChat,
  onOpenKnowledgeBase,
  onSelectConversation,
}: {
  activeView: "chat" | "knowledge";
  conversations: Conversation[];
  activeConversationId: string | null;
  onNewChat: () => void;
  onOpenKnowledgeBase: () => void;
  onSelectConversation: (id: string) => void;
}) {
  return (
    <div className="flex h-full flex-col px-4 py-5">
      <a
        className="mb-8 flex items-center gap-3 px-1 text-[15px] font-semibold tracking-tight text-foreground"
        href="/"
      >
        <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
          <Sparkles aria-hidden="true" className="size-4.5" />
        </span>
        Knowledge Assistant
      </a>

      <Button
        className="h-10 w-full justify-start gap-2.5 rounded-xl shadow-sm"
        onClick={onNewChat}
      >
        <Plus aria-hidden="true" className="size-4" />
        New chat
      </Button>

      <nav aria-label="Workspace" className="mt-5 space-y-1">
        <Button
          aria-current={activeView === "knowledge" ? "page" : undefined}
          className="h-10 w-full justify-start gap-3 rounded-xl px-3 text-muted-foreground"
          onClick={onOpenKnowledgeBase}
          variant={activeView === "knowledge" ? "secondary" : "ghost"}
        >
          <BookOpen aria-hidden="true" className="size-4" />
          Knowledge base
        </Button>
      </nav>

      <div className="mb-2 mt-8 flex items-center justify-between px-2">
        <h2 className="text-xs font-medium text-muted-foreground">
          Recent chats
        </h2>
        {conversations.length > 0 && (
          <span className="text-[11px] text-muted-foreground">
            This session
          </span>
        )}
      </div>
      <nav
        aria-label="Recent chats"
        className="min-h-0 flex-1 space-y-1 overflow-y-auto"
      >
        {conversations.length === 0 ? (
          <p className="px-2 py-2 text-xs leading-5 text-muted-foreground">
            Your chats will appear here while this page is open.
          </p>
        ) : (
          conversations.map((conversation) => (
            <Button
              aria-current={
                activeConversationId === conversation.id ? "page" : undefined
              }
              className="h-auto min-h-9 w-full justify-start gap-2.5 overflow-hidden rounded-lg px-2.5 py-2 text-left text-xs font-normal text-muted-foreground"
              key={conversation.id}
              onClick={() => onSelectConversation(conversation.id)}
              title={conversation.title}
              variant={
                activeConversationId === conversation.id ? "secondary" : "ghost"
              }
            >
              <MessageSquareText
                aria-hidden="true"
                className="size-4 shrink-0"
              />
              <span className="truncate">{conversation.title}</span>
            </Button>
          ))
        )}
      </nav>

      <div className="mt-4 border-t pt-4">
        <div className="flex items-start gap-2.5 rounded-xl bg-muted/60 p-3">
          <CircleHelp
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
          />
          <p className="text-xs leading-5 text-muted-foreground">
            Conversations are temporary and are not saved after you close or
            refresh this page.
          </p>
        </div>
      </div>
    </div>
  );
}
