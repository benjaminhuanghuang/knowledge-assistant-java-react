import { FileText, Search, Upload } from "lucide-react";

import { Button } from "@/components/ui/button";

export function KnowledgeBasePage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-8 sm:px-8 sm:py-12">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="mb-2 text-sm text-muted-foreground">
            Workspace <span className="px-1">/</span> Knowledge base
          </p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Your knowledge base
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            Add trusted documents and ask questions grounded in your own
            knowledge.
          </p>
        </div>
        <Button
          className="gap-2"
          disabled
          title="Document upload is not available until the backend API is implemented."
        >
          <Upload aria-hidden="true" className="size-4" />
          Upload documents
        </Button>
      </div>

      <section
        aria-labelledby="knowledge-empty-title"
        className="mt-8 flex min-h-72 flex-1 flex-col items-center justify-center rounded-2xl border border-dashed bg-card/60 px-6 py-12 text-center"
      >
        <div className="mb-4 flex size-12 items-center justify-center rounded-2xl border bg-background">
          <FileText
            aria-hidden="true"
            className="size-5 text-muted-foreground"
          />
        </div>
        <h2
          className="text-lg font-semibold tracking-tight"
          id="knowledge-empty-title"
        >
          Your sources will live here
        </h2>
        <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
          Upload documents to make them available for grounded answers.
          Supported formats will include PDF, DOCX, TXT, and Markdown.
        </p>
        <div
          className="mt-6 flex max-w-xl items-start gap-3 rounded-xl border bg-muted/40 p-4 text-left"
          role="status"
        >
          <Search
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
          />
          <p className="text-xs leading-5 text-muted-foreground">
            Document listing, upload, and indexing APIs are not implemented in
            the backend yet. No files have been uploaded or indexed.
          </p>
        </div>
      </section>
    </main>
  );
}
