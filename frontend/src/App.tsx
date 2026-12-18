import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";

import { ApiOnlineStatus } from "@/components/ApiOnlineStatus";
import { Button } from "@/components/ui/button";
import { KnowledgeBasePage } from "@/components/KnowledgeBasePage";
import { SidebarContent } from "@/components/SidebarContent";
import {
  StreamChatPage,
  type StreamChatPageHandle,
} from "@/components/StreamChatPage";
import { useApiHealth } from "@/hooks/useApiHealth";
import { type Conversation, type RequestError } from "@/types/chat";
// import { ChatPage } from "./components/ChatPage";

function App() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<
    string | null
  >(null);
  const [activeView, setActiveView] = useState<"chat" | "knowledge">("chat");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sendingConversationId, setSendingConversationId] = useState<
    string | null
  >(null);
  const [requestErrors, setRequestErrors] = useState<
    Record<string, RequestError>
  >({});
  const apiOnline = useApiHealth();
  const mobileDialogRef = useRef<HTMLDialogElement>(null);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const chatPageRef = useRef<StreamChatPageHandle>(null);

  const activeConversation = conversations.find(
    (conversation) => conversation.id === activeConversationId,
  );

  useEffect(() => {
    const dialog = mobileDialogRef.current;
    if (mobileMenuOpen && dialog && !dialog.open) dialog.showModal();
  }, [mobileMenuOpen]);

  function startNewChat() {
    setActiveConversationId(null);
    setActiveView("chat");
    setMobileMenuOpen(false);
    chatPageRef.current?.resetComposer();
  }

  function openKnowledgeBase() {
    setActiveView("knowledge");
    setMobileMenuOpen(false);
  }

  function selectConversation(conversationId: string) {
    setActiveConversationId(conversationId);
    setActiveView("chat");
    setMobileMenuOpen(false);
  }

  function closeMobileMenu() {
    setMobileMenuOpen(false);
    requestAnimationFrame(() => mobileMenuButtonRef.current?.focus());
  }

  const sidebarProps = {
    activeView,
    conversations,
    activeConversationId,
    onNewChat: startNewChat,
    onOpenKnowledgeBase: openKnowledgeBase,
    onSelectConversation: selectConversation,
  };

  return (
    <div className="flex min-h-svh bg-background text-foreground">
      <aside
        aria-label="Main navigation"
        className="hidden w-66 shrink-0 border-r bg-card md:block"
      >
        <SidebarContent {...sidebarProps} />
      </aside>

      {mobileMenuOpen && (
        <dialog
          aria-label="Main navigation"
          className="fixed inset-0 m-0 h-dvh w-screen max-w-none border-0 bg-transparent p-0 backdrop:bg-black/40 md:hidden"
          onCancel={closeMobileMenu}
          onClose={closeMobileMenu}
          onClick={(event) => {
            if (event.target === event.currentTarget) closeMobileMenu();
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              closeMobileMenu();
            }
          }}
          ref={mobileDialogRef}
        >
          <aside className="h-full w-[min(84vw,300px)] bg-card shadow-2xl">
            <div className="flex h-14 items-center justify-between border-b px-4">
              <span className="text-sm font-semibold">Menu</span>
              <Button
                aria-label="Close navigation"
                onClick={closeMobileMenu}
                size="icon"
                variant="ghost"
              >
                <X aria-hidden="true" />
              </Button>
            </div>
            <SidebarContent {...sidebarProps} />
          </aside>
        </dialog>
      )}

      <div className="flex min-h-svh min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center justify-between border-b bg-background/90 px-4 backdrop-blur sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              aria-label="Open navigation"
              className="md:hidden"
              onClick={() => setMobileMenuOpen(true)}
              ref={mobileMenuButtonRef}
              size="icon"
              variant="ghost"
            >
              <Menu aria-hidden="true" />
            </Button>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">
                {activeView === "knowledge"
                  ? "Knowledge base"
                  : (activeConversation?.title ?? "New chat")}
              </p>
              <p className="hidden text-xs text-muted-foreground sm:block">
                {activeView === "knowledge"
                  ? "Manage your reference documents"
                  : "Current session"}
              </p>
            </div>
          </div>
          <ApiOnlineStatus apiOnline={apiOnline} />
        </header>

        {activeView === "knowledge" ? (
          <KnowledgeBasePage />
        ) : (
          <StreamChatPage
            activeConversationId={activeConversationId}
            conversations={conversations}
            ref={chatPageRef}
            requestErrors={requestErrors}
            sendingConversationId={sendingConversationId}
            setActiveConversationId={setActiveConversationId}
            setConversations={setConversations}
            setRequestErrors={setRequestErrors}
            setSendingConversationId={setSendingConversationId}
          />
          // <ChatPage
          //   activeConversationId={activeConversationId}
          //   conversations={conversations}
          //   ref={chatPageRef}
          //   requestErrors={requestErrors}
          //   sendingConversationId={sendingConversationId}
          //   setActiveConversationId={setActiveConversationId}
          //   setConversations={setConversations}
          //   setRequestErrors={setRequestErrors}
          //   setSendingConversationId={setSendingConversationId}
          // />
        )}
      </div>
    </div>
  );
}

export default App;
