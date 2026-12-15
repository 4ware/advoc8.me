ALTER TABLE "invitation" ADD COLUMN "position" text DEFAULT 'employee' NOT NULL;--> statement-breakpoint
ALTER TABLE "member" ADD COLUMN "position" text DEFAULT 'employee' NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "is_admin" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Until now every member founded their Kanzlei at signup.
UPDATE "member" SET "position" = 'lawyer' WHERE "role" = 'owner';
