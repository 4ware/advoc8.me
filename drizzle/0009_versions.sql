CREATE TABLE "record_version" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"client_id" text,
	"entity" text NOT NULL,
	"entity_id" text NOT NULL,
	"number" integer NOT NULL,
	"title" text NOT NULL,
	"action" text NOT NULL,
	"user_id" text,
	"user_name" text NOT NULL,
	"before" jsonb,
	"after" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "record_version_number_unique" UNIQUE("entity","entity_id","number")
);
--> statement-breakpoint
ALTER TABLE "record_version" ADD CONSTRAINT "record_version_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "record_version" ADD CONSTRAINT "record_version_client_id_client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."client"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "record_version" ADD CONSTRAINT "record_version_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "record_version_organization_idx" ON "record_version" USING btree ("organization_id","id");--> statement-breakpoint
CREATE INDEX "record_version_client_idx" ON "record_version" USING btree ("client_id");