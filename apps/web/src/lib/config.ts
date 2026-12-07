export const APP_NAME = "v0";
/** UX only: the API enforces the real limit. */
export const MAX_QUESTION_LENGTH = 1000;
/** Vercel functions reject request bodies above ~4.5 MB; the API itself allows 10 MB. */
export const MAX_UPLOAD_MB = Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB ?? 4);
export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;