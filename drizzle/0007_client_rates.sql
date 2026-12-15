CREATE TABLE "client_rate" (
	"client_id" text NOT NULL,
	"position" text NOT NULL,
	"hourly_rate" integer NOT NULL,
	CONSTRAINT "client_rate_client_id_position_pk" PRIMARY KEY("client_id","position")
);
--> statement-breakpoint
ALTER TABLE "client_rate" ADD CONSTRAINT "client_rate_client_id_client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."client"("id") ON DELETE cascade ON UPDATE no action;