CREATE TABLE "media_requests" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"user_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"done_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "media_requests" ADD CONSTRAINT "media_requests_user_id_ba_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."ba_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "media_requests_open_title_idx" ON "media_requests" USING btree (lower("title")) WHERE "media_requests"."done_at" IS NULL;