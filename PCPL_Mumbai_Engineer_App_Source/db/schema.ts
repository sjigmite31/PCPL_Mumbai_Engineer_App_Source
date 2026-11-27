import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
export const visits = sqliteTable('visits', {
 id:text('id').primaryKey(), ownerId:text('owner_id'), payload:text('payload').notNull(), revision:integer('revision').notNull(), updatedAt:text('updated_at').notNull()
});
export const pcplUsers = sqliteTable('pcpl_users', {
 id:text('id').primaryKey(), login:text('login').notNull().unique(), name:text('name').notNull(), role:text('role').notNull(), pinHash:text('pin_hash').notNull(), salt:text('salt').notNull(), active:integer('active').notNull().default(1)
});
export const pcplSessions = sqliteTable('pcpl_sessions', {tokenHash:text('token_hash').primaryKey(),userId:text('user_id').notNull(),expires:integer('expires').notNull()});
export const loginAttempts = sqliteTable('pcpl_login_attempts', {key:text('key').primaryKey(),count:integer('count').notNull(),resetAt:integer('reset_at').notNull()});
export const photoOwners = sqliteTable('pcpl_photo_owners', {visitId:text('visit_id').primaryKey(),userId:text('user_id').notNull()});

export const assignments = sqliteTable('pcpl_assignments', {id:text('id').primaryKey(),caseId:text('case_id').notNull().unique(),engineerId:text('engineer_id').notNull(),payload:text('payload').notNull(),createdAt:text('created_at').notNull()});
