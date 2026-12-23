"use client";

import { useState, type FormEvent } from "react";
import { Download, LoaderCircle, RotateCcw, Trash2, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_MB } from "@/lib/config";
import { describeError } from "@/lib/errors";
import { formatBytes, formatDate } from "@/lib/format";
import {
  useDeleteDocument,
  useDocuments,
  useReprocessDocument,
  useRole,
  useUploadDocument,
} from "@/lib/queries";
import type { DocumentItem } from "@/lib/types";

function UploadForm({ orgId }: { orgId: string }) {
  const upload = useUploadDocument(orgId);
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = new FormData(form).get("file");

    if (!(file instanceof File) || file.size === 0) {
      setError("Choose a file first.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError(`The file is larger than ${MAX_UPLOAD_MB} MB.`);
      return;
    }

    setError(null);
    const payload = new FormData();
    payload.append("file", file);
    upload.mutate(payload, {
      onSuccess: () => form.reset(),
      onError: (uploadError) => setError(describeError(uploadError)),
    });
  }

  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-card/75 p-4 backdrop-blur-sm sm:p-5"
    >
      <Input
        type="file"
        name="file"
        accept=".pdf,.txt,.md"
        aria-label="Document to upload"
        className="max-w-sm"
      />
      <Button type="submit" disabled={upload.isPending}>
        {upload.isPending ? (
          <LoaderCircle className="size-4 animate-spin" aria-hidden />
        ) : (
          <Upload className="size-4" aria-hidden />
        )}
        Upload
      </Button>
      <p className="basis-full text-xs text-muted-foreground">
        PDF, TXT or Markdown, up to {MAX_UPLOAD_MB} MB.
      </p>
      {error && (
        <p role="alert" className="basis-full text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}

function StatusBadge({ status }: { status: DocumentItem["status"] }) {
  if (status === "ready") return <Badge>Ready</Badge>;
  if (status === "failed") return <Badge variant="destructive">Failed</Badge>;
  return (
    <Badge variant="secondary" className="gap-1">
      <LoaderCircle className="size-3 animate-spin" aria-hidden />
      {status === "pending" ? "Queued" : "Processing"}
    </Badge>
  );
}

function DocumentRow({ orgId, document }: { orgId: string; document: DocumentItem }) {
  const role = useRole(orgId);
  const remove = useDeleteDocument(orgId);
  const reprocess = useReprocessDocument(orgId);
  const canDelete = role === "owner" || role === "admin";

  function onDelete() {
    if (!window.confirm(`Delete "${document.original_name}"? This cannot be undone.`)) return;
    remove.mutate(document.id);
  }

  const error = remove.error ?? reprocess.error;

  return (
    <li className="rounded-xl border border-white/10 bg-card/75 p-4 backdrop-blur-sm transition-colors hover:border-white/20">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{document.original_name}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {formatBytes(document.size_bytes)} · {formatDate(document.created_at)}
            {document.uploaded_by ? ` · ${document.uploaded_by}` : ""}
          </p>
        </div>

        <StatusBadge status={document.status} />

        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" asChild>
            <a
              href={`/api/backend/organizations/${orgId}/documents/${document.id}/download`}
              aria-label={`Download ${document.original_name}`}
            >
              <Download className="size-4" />
            </a>
          </Button>

          {document.status === "failed" && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Reprocess"
              disabled={reprocess.isPending}
              onClick={() => reprocess.mutate(document.id)}
            >
              <RotateCcw className="size-4" />
            </Button>
          )}

          {canDelete && (
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Delete ${document.original_name}`}
              disabled={remove.isPending}
              onClick={onDelete}
            >
              <Trash2 className="size-4" />
            </Button>
          )}
        </div>
      </div>

      {document.status === "failed" && document.error_message && (
        <p className="mt-3 text-sm text-destructive">{document.error_message}</p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {describeError(error)}
        </p>
      )}
    </li>
  );
}

export function DocumentsView({ orgId }: { orgId: string }) {
  const documents = useDocuments(orgId);

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 lg:py-10">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Documents</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The assistant answers using only these documents.
        </p>
      </div>

      <UploadForm orgId={orgId} />

      {documents.isPending && <p className="text-sm text-muted-foreground">Loading…</p>}
      {documents.isError && (
        <p role="alert" className="text-sm text-destructive">
          {describeError(documents.error)}
        </p>
      )}

      {documents.data && documents.data.results.length === 0 && (
        <p className="rounded-xl border border-white/10 bg-card/75 p-5 text-sm text-muted-foreground backdrop-blur-sm">
          No documents yet. Upload one to start asking questions.
        </p>
      )}

      {documents.data && documents.data.results.length > 0 && (
        <>
          <ul className="space-y-3">
            {documents.data.results.map((document) => (
              <DocumentRow key={document.id} orgId={orgId} document={document} />
            ))}
          </ul>
          {documents.data.next && (
            <p className="text-xs text-muted-foreground">
              Showing the latest {documents.data.results.length} of {documents.data.count}.
            </p>
          )}
        </>
      )}
    </div>
  );
}