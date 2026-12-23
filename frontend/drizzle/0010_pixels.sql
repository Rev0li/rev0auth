CREATE TABLE "pixels" (
	"cell" integer PRIMARY KEY NOT NULL,
	"color" smallint NOT NULL,
	"user_id" text,
	"painted_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "pixels" ADD CONSTRAINT "pixels_user_id_ba_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."ba_users"("id") ON DELETE set null ON UPDATE no action;