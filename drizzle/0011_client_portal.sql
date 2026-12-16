CREATE TABLE "client_intake" (
	"id" text PRIMARY KEY NOT NULL,
	"client_id" text NOT NULL,
	"status" text DEFAULT 'requested' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"data" jsonb,
	"requested_by" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"submitted_by" text DEFAULT '' NOT NULL,
	"submitted_at" timestamp,
	"accepted_by" text DEFAULT '' NOT NULL,
	"accepted_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "legal_case" ADD COLUMN "visible_to_client" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "legal_case" ADD COLUMN "client_note" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "legal_case" ADD COLUMN "client_note_at" timestamp;--> statement-breakpoint
ALTER TABLE "client_communication" ADD COLUMN "read_at" timestamp;--> statement-breakpoint
ALTER TABLE "document" ADD COLUMN "from_client" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "document" ADD COLUMN "seen_at" timestamp;--> statement-breakpoint
ALTER TABLE "client_intake" ADD CONSTRAINT "client_intake_client_id_client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."client"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "client_intake_client_idx" ON "client_intake" USING btree ("client_id","created_at");--> statement-breakpoint
-- Everything from before counts as read.
UPDATE "client_communication" SET "read_at" = "created_at";
