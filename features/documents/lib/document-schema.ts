import { sql } from "drizzle-orm"
import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core"
import { organization } from "@/features/auth/lib/auth-schema"
import { legalCase } from "@/features/cases/lib/case-schema"
import { client } from "@/features/clients/lib/client-schema"
import {
  documentCategories,
  fileTypeNames,
  textStatuses,
  type GeneratedFormat,
} from "@/features/documents/types/document"

const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" })

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID())
const createdAt = () => timestamp("created_at").defaultNow().notNull()
const organizationId = () =>
  text("organization_id")
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" })

export const document = pgTable(
  "document",
  {
    id: id(),
    organizationId: organizationId(),
    clientId: text("client_id").references(() => client.id, { onDelete: "cascade" }),
    /** Always a case of the same client. */
    caseId: text("case_id").references(() => legalCase.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    category: text("category", { enum: documentCategories }).notNull(),
    /** Number of the latest version. */
    currentVersion: integer("current_version").default(1).notNull(),
    /** The version the client sees in the portal; null if none. */
    sharedVersion: integer("shared_version"),
    sharedAt: timestamp("shared_at"),
    sharedBy: text("shared_by").default("").notNull(),
    /** Uploaded by the client in the portal. */
    fromClient: boolean("from_client").default(false).notNull(),
    /** When someone in the Kanzlei first opened the client's upload. */
    seenAt: timestamp("seen_at"),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("document_organization_idx").on(table.organizationId, table.updatedAt),
    index("document_client_idx").on(table.clientId),
    index("document_case_idx").on(table.caseId),
  ]
)

/** Versions are only ever added, never changed. */
export const documentVersion = pgTable(
  "document_version",
  {
    id: id(),
    documentId: text("document_id")
      .notNull()
      .references(() => document.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    /** Where the file lies in the object storage. */
    fileKey: text("file_key").notNull(),
    fileName: text("file_name").notNull(),
    fileType: text("file_type", { enum: fileTypeNames }).notNull(),
    size: integer("size").notNull(),
    note: text("note").default("").notNull(),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
    /** What the file was created from, to continue writing; null for uploads. */
    source: jsonb("source").$type<{ content: string; format: GeneratedFormat }>(),
    textStatus: text("text_status", { enum: textStatuses }).default("pending").notNull(),
    text: text("text").default("").notNull(),
    search: tsvector("search").generatedAlwaysAs(sql`to_tsvector('german', "text")`),
  },
  (table) => [
    unique("document_version_number_unique").on(table.documentId, table.number),
    index("document_version_search_idx").using("gin", table.search),
    // Finds parts of compound words, such as "vertrag" in "Mietvertrag".
    index("document_version_text_idx").using("gin", table.text.op("gin_trgm_ops")),
  ]
)

/**
 * Files in the storage that no version needs. New files are listed until their
 * version is saved, so nothing confidential is left behind after a failure.
 */
export const documentTrash = pgTable("document_trash", {
  fileKey: text("file_key").primaryKey(),
  deleteAfter: timestamp("delete_after").notNull(),
})

export const documentTemplate = pgTable(
  "document_template",
  {
    id: id(),
    organizationId: organizationId(),
    title: text("title").notNull(),
    category: text("category", { enum: documentCategories }).notNull(),
    content: text("content").notNull(),
    updatedBy: text("updated_by").notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [index("document_template_organization_idx").on(table.organizationId)]
)
