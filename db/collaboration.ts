import { sqliteTable, text, integer, index, uniqueIndex } from "drizzle-orm/sqlite-core";
export const spaces = sqliteTable("care_spaces",{
 id:text("id").primaryKey(), owner:text("owner").notNull(), ownerEmail:text("owner_email"), name:text("name").notNull(), type:text("type").notNull(), created:integer("created").notNull(), avatarVersion:integer("avatar_version").notNull().default(0)
},t=>[index("care_spaces_owner").on(t.owner)]);
export const members = sqliteTable("care_members",{
 id:text("id").primaryKey(), space:text("space").notNull(), email:text("email").notNull(), role:text("role").notNull(), scope:text("scope").notNull(), active:integer("active").notNull(), specialty:text("specialty").notNull().default("General support")
},t=>[uniqueIndex("care_member_unique").on(t.space,t.email),index("care_member_email").on(t.email)]);
export const entries = sqliteTable("care_entries",{
 id:text("id").primaryKey(), space:text("space").notNull(), profileId:text("profile_id"), author:text("author").notNull(), kind:text("kind").notNull(), area:text("area").notNull(), title:text("title").notNull(), body:text("body").notNull(), progress:integer("progress").notNull(), date:text("date").notNull(), created:integer("created").notNull(), assignee:text("assignee"), reviewedAt:integer("reviewed_at")
},t=>[index("care_entries_space").on(t.space)]);
export const careProfileAccess=sqliteTable("care_profile_access",{
 id:text("id").primaryKey(),space:text("space").notNull(),profile:text("profile").notNull(),email:text("email").notNull(),scope:text("scope").notNull(),grantedBy:text("granted_by").notNull(),created:integer("created").notNull(),revokedAt:integer("revoked_at")
},t=>[uniqueIndex("care_profile_access_unique").on(t.space,t.profile,t.email),index("care_profile_access_member").on(t.space,t.email),index("care_profile_access_profile").on(t.profile)]);
export const institutionSettings=sqliteTable("institution_settings",{
 space:text("space").primaryKey(),context:text("context").notNull(),agreementStatus:text("agreement_status").notNull().default("Not reviewed"),retentionReviewAt:integer("retention_review_at"),updatedBy:text("updated_by").notNull(),updatedAt:integer("updated_at").notNull()
});
export const institutionAuthorizations=sqliteTable("institution_authorizations",{
 id:text("id").primaryKey(),space:text("space").notNull(),profile:text("profile").notNull(),authorizerName:text("authorizer_name").notNull(),authorizerEmail:text("authorizer_email").notNull(),authorityType:text("authority_type").notNull(),recipientEmail:text("recipient_email").notNull(),scope:text("scope").notNull(),purpose:text("purpose").notNull(),expiresAt:integer("expires_at").notNull(),status:text("status").notNull(),recordedBy:text("recorded_by").notNull(),created:integer("created").notNull(),withdrawnAt:integer("withdrawn_at")
},t=>[index("institution_authorizations_member").on(t.space,t.profile,t.recipientEmail,t.scope),index("institution_authorizations_expiry").on(t.expiresAt)]);
export const patientProfiles = sqliteTable("patient_profiles",{
 id:text("id").primaryKey(), space:text("space").notNull(), name:text("name").notNull(),
 age:text("age").notNull().default(""), diagnoses:text("diagnoses").notNull().default("[]"),
 overview:text("overview").notNull(), communication:text("communication").notNull(),
 strengths:text("strengths").notNull(), needs:text("needs").notNull(),
 routines:text("routines").notNull(), safety:text("safety").notNull(),
 medications:text("medications").notNull().default(""), medicalCare:text("medical_care").notNull().default(""),
 medicationsAudience:text("medications_audience").notNull().default("Team"),medicalCareAudience:text("medical_care_audience").notNull().default("Team"),
 avatarVersion:integer("avatar_version").notNull().default(0),
 supports:text("supports").notNull(), goals:text("goals").notNull(),
 journey:text("journey").notNull(), privateNotes:text("private_notes").notNull(),
 updatedAt:integer("updated_at").notNull(), updatedBy:text("updated_by").notNull()
},t=>[index("patient_profiles_space").on(t.space)]);
export const patientUpdates = sqliteTable("patient_updates",{
 id:text("id").primaryKey(), profile:text("profile").notNull(), space:text("space").notNull(),
 author:text("author").notNull(), kind:text("kind").notNull(), area:text("area").notNull(),
 body:text("body").notNull(), created:integer("created").notNull()
},t=>[index("patient_updates_profile_created").on(t.profile,t.created)]);
export const audit = sqliteTable("care_audit",{
 id:text("id").primaryKey(), space:text("space").notNull(), actor:text("actor").notNull(), action:text("action").notNull(), created:integer("created").notNull()
},t=>[index("care_audit_space").on(t.space)]);

export const messages = sqliteTable("care_messages",{
 id:text("id").primaryKey(),
 space:text("space").notNull(),
 sender:text("sender").notNull(),
 recipient:text("recipient").notNull(),
 template:text("template").notNull(),
 created:integer("created").notNull()
},t=>[index("care_messages_thread").on(t.space,t.sender,t.recipient,t.created)]);

export const teamPreferences=sqliteTable("team_preferences",{
 userId:text("user_id").primaryKey(),role:text("role").notNull(),specialty:text("specialty").notNull(),updated:integer("updated").notNull()
});
export const careInvitations=sqliteTable("care_invitations",{
 id:text("id").primaryKey(),space:text("space").notNull(),email:text("email").notNull(),role:text("role").notNull(),scope:text("scope").notNull(),specialty:text("specialty").notNull(),invitedBy:text("invited_by").notNull(),created:integer("created").notNull(),expires:integer("expires").notNull(),acceptedAt:integer("accepted_at"),acceptedBy:text("accepted_by"),revokedAt:integer("revoked_at")
},t=>[index("care_invitations_email").on(t.email),index("care_invitations_space").on(t.space)]);
export const careHandoffRequests=sqliteTable("care_handoff_requests",{
 id:text("id").primaryKey(),space:text("space").notNull(),profile:text("profile").notNull(),managerSpace:text("manager_space").notNull(),managerProfile:text("manager_profile").notNull(),requesterId:text("requester_id").notNull(),requesterEmail:text("requester_email").notNull(),role:text("role").notNull(),scope:text("scope").notNull(),specialty:text("specialty").notNull(),created:integer("created").notNull(),expires:integer("expires").notNull(),status:text("status").notNull().default("Pending"),decidedAt:integer("decided_at")
},t=>[index("care_handoff_requests_profile").on(t.profile,t.status),index("care_handoff_requests_requester").on(t.requesterId,t.status)]);
