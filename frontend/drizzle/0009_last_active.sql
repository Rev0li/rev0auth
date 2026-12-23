ALTER TABLE "ba_users" ADD COLUMN "last_active_at" timestamp;--> statement-breakpoint
-- Point de départ : la dernière connexion encore connue (sessions gardées en base)
UPDATE "ba_users" SET "last_active_at" = (SELECT max("created_at") FROM "ba_sessions" WHERE "ba_sessions"."user_id" = "ba_users"."id");
