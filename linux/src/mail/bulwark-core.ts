// Re-export Bulwark's shared TypeScript JMAP core directly from the parent repo.
// The Linux shims in src/shims/ satisfy the minimal Expo/RN surfaces used by
// jmap-client.ts and email.ts (credentials, storage, crypto, SSE).

export {
    AuthenticationError,
    InvalidTokenError,
    jmapClient,
    NetworkError,
    RateLimitError,
    RequestTimeoutError,
    TotpRequiredError,
} from "../../../src/api/jmap-client";

export {
    archiveEmails,
    deleteEmail,
    destroyEmails,
    getEmails,
    getFullEmail,
    getMailboxes,
    moveEmail,
    patchKeywordsForEmails,
    queryEmailPage,
    searchEmails,
    sendEmail,
    type OutgoingEmail,
} from "../../../src/api/email";

export { getIdentities } from "../../../src/api/identity";

export type {
    Attachment,
    Email,
    EmailAddress,
    Identity,
    JMAPSession,
    Mailbox,
} from "../../../src/api/types";
