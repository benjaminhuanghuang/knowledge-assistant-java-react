import { ChevronDown, FileText, Sparkles } from "lucide-react";
import ReactMarkdown from "react-markdown";

import type { Message } from "@/types/chat";

export function MessageItem({ message }: { message: Message }) {
  if (message.role === "user") {
    return (
      <article className="flex justify-end">
        <p className="max-w-[88%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-primary px-4 py-3 text-sm leading-6 text-primary-foreground sm:max-w-[80%]">
          {message.content}
        </p>
      </article>
    );
  }

  return (
    <article className="flex gap-3.5">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl border bg-card">
        <Sparkles aria-hidden="true" className="size-4 text-primary" />
      </span>
      <div className="min-w-0 flex-1 pt-1">
        <div className="assistant-markdown max-w-none wrap-break-word text-sm leading-7 text-foreground [&_a]:text-primary [&_a]:underline-offset-4 [&_hr]:border-border">
          <ReactMarkdown>{message.content}</ReactMarkdown>
        </div>

        {message.sources.length > 0 && (
          <div className="mt-5 space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Sources</p>
            {message.sources.map((source) => (
              <details
                className="group rounded-xl border bg-card text-sm"
                key={`${source.documentId}-${source.page ?? "source"}`}
              >
                <summary className="flex cursor-pointer list-none items-center gap-2.5 px-3 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                  <FileText
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {source.displayName}
                  </span>
                  {source.page !== undefined && (
                    <span className="shrink-0 text-xs text-muted-foreground">
                      Page {source.page}
                    </span>
                  )}
                  <ChevronDown
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                  />
                </summary>
                {source.excerpt && (
                  <p className="border-t px-3 py-3 text-xs leading-5 text-muted-foreground">
                    {source.excerpt}
                  </p>
                )}
              </details>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
