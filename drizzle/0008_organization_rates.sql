CREATE TABLE "organization_rate" (
	"organization_id" text NOT NULL,
	"position" text NOT NULL,
	"hourly_rate" integer NOT NULL,
	CONSTRAINT "organization_rate_organization_id_position_pk" PRIMARY KEY("organization_id","position")
);
--> statement-breakpoint
ALTER TABLE "organization_rate" ADD CONSTRAINT "organization_rate_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- The single rate there was so far becomes the rate of every position.
INSERT INTO "organization_rate" ("organization_id", "position", "hourly_rate")
SELECT "organization_id", "position", "hourly_rate" FROM "billing_settings"
CROSS JOIN (VALUES ('lawyer'), ('employee'), ('trainee')) AS "positions" ("position")
WHERE "hourly_rate" > 0;--> statement-breakpoint
ALTER TABLE "billing_settings" DROP COLUMN "hourly_rate";