import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";
export const permissionDrafts = sqliteTable("permission_drafts", {
 id: text("id").primaryKey(),
 space: text("space").notNull(),
 creatorId: text("creator_id").notNull(),
 discloser: text("discloser").notNull(),
 recipient: text("recipient").notNull(),
 recordCategory: text("record_category").notNull(),
 purpose: text("purpose").notNull(),
 signerName: text("signer_name").notNull(),
 status: text("status").notNull(),
 created: integer("created").notNull(),
 withdrawn: integer("withdrawn"),
}, t=>[index("permission_drafts_space").on(t.space)]);
