import { translateOr, useAuthStore, useTranslate } from "@/shared";
import type { AxiosProgressEvent } from "axios";
import { useState } from "react";
import { UPLOAD_LIMITS, type UploadKind, type UploadLimit } from "../constants/create-ticket";
import { uploadIncidentFile, uploadIncidentVideo } from "../services/file-upload";
import { buildUploadedDocuments } from "../utils/create-incident-documents";
import { fillPlaceholders } from "../utils/mobile-change-review";

export interface TicketUpload {
  id: string;
  kind: UploadKind;
  file: File;
  status: "uploading" | "done" | "failed";
  /** How much of the file has been sent, 0-100. 100 can still be "uploading" while the server finishes. */
  progress: number;
  fileStoreId?: string;
  masterFileStoreId?: string;
}

let nextId = 0;

/**
 * Photos, videos and FIR documents for a new ticket, or a Ticket Summary action's files: each file is
 * checked against micro-ui's limits (or the caller's)
 * and uploaded as soon as it is picked, so the ticket only carries file store ids.
 */
export function useTicketUploads(overrides: Partial<Record<UploadKind, UploadLimit>> = {}) {
  const { t } = useTranslate();
  const accessToken = useAuthStore((state) => state.accessToken);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);
  const [uploads, setUploads] = useState<TicketUpload[]>([]);
  const [errors, setErrors] = useState<Partial<Record<UploadKind, string>>>({});

  const update = (id: string, patch: Partial<TicketUpload>) =>
    setUploads((current) => current.map((upload) => (upload.id === id ? { ...upload, ...patch } : upload)));

  /** Sends one file and keeps its entry up to date: progress as it goes, then done or failed. */
  const start = (id: string, kind: UploadKind, file: File, tenantId: string, token: string) => {
    const upload = kind === "video" ? uploadIncidentVideo : uploadIncidentFile;
    const onProgress = (event: AxiosProgressEvent) => {
      if (event.progress !== undefined) {
        update(id, { progress: Math.round(event.progress * 100) });
      }
    };
    upload(file, tenantId, token, onProgress)
      .then(({ fileStoreId, masterFileStoreId }) =>
        update(id, { status: "done", progress: 100, fileStoreId, masterFileStoreId }),
      )
      .catch(() => {
        update(id, { status: "failed" });
        setErrors((current) => ({
          ...current,
          [kind]: translateOr(t, "CS_FILE_UPLOAD_ERROR", "File could not be uploaded"),
        }));
      });
  };

  const add = (kind: UploadKind, files: File[]) => {
    const limits = { ...UPLOAD_LIMITS, ...overrides }[kind];
    const room = limits.maxFiles - uploads.filter((upload) => upload.kind === kind).length;
    let error: string | undefined;
    if (files.length > room) {
      error = translateOr(t, "IM_MAX_FILES_REACHED", "You have reached the maximum number of files");
    }
    const accepted = files.slice(0, Math.max(room, 0)).filter((file) => {
      if (file.size > limits.maxBytes) {
        // Its own limit (videos 50 MB, photos 10 MB, documents 5 MB). The shared
        // CS_MAXIMUM_UPLOAD_SIZE_EXCEEDED message always says 5MB.
        error = fillPlaceholders(
          translateOr(t, "IM_UPLOAD_SIZE_EXCEEDED", "Please upload file of less than {{size}}MB"),
          { size: Math.round(limits.maxBytes / (1024 * 1024)) },
        );
        return false;
      }
      if (!limits.pattern.test(file.type || file.name)) {
        error = translateOr(t, "NOT_SUPPORTED_FILE_TYPE", "This file type is not supported");
        return false;
      }
      return true;
    });
    setErrors((current) => ({ ...current, [kind]: error }));
    if (!accessToken || !employeeTenantId) {
      return;
    }

    for (const file of accepted) {
      nextId += 1;
      const id = `upload-${nextId}`;
      setUploads((current) => [...current, { id, kind, file, status: "uploading", progress: 0 }]);
      start(id, kind, file, employeeTenantId, accessToken);
    }
  };

  /** Sends a failed file again, in the same entry, so it keeps its place in the list. */
  const retry = (id: string) => {
    const failed = uploads.find((upload) => upload.id === id && upload.status === "failed");
    if (!failed || !accessToken || !employeeTenantId) {
      return;
    }
    update(id, { status: "uploading", progress: 0 });
    setErrors((current) => ({ ...current, [failed.kind]: undefined }));
    start(id, failed.kind, failed.file, employeeTenantId, accessToken);
  };

  const remove = (id: string) => setUploads((current) => current.filter((upload) => upload.id !== id));

  const done = uploads.filter((upload) => upload.status === "done" && upload.fileStoreId);

  return {
    /** The limits in force, with the caller's overrides. */
    limits: { ...UPLOAD_LIMITS, ...overrides } as Record<UploadKind, UploadLimit>,
    uploads,
    errors,
    add,
    remove,
    retry,
    isUploading: uploads.some((upload) => upload.status === "uploading"),
    hasFir: done.some((upload) => upload.kind === "fir"),
    /** Finished files of one kind, as the user picked them: a video is one, though documents lists its HLS copy too. */
    doneCount: (kind: UploadKind) => done.filter((upload) => upload.kind === kind).length,
    /** What the ticket carries: the finished uploads, as micro-ui lists them. */
    documents: buildUploadedDocuments(
      done.map((upload) => ({
        file: upload.file,
        kind: upload.kind,
        fileStoreId: upload.fileStoreId!,
        masterFileStoreId: upload.masterFileStoreId,
      })),
    ),
  };
}
