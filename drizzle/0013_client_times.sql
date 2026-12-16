ALTER TABLE "time_entry" ALTER COLUMN "case_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "time_entry" ADD COLUMN "client_id" text;--> statement-breakpoint
ALTER TABLE "time_entry" ADD CONSTRAINT "time_entry_client_id_client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."client"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "time_entry_client_idx" ON "time_entry" USING btree ("client_id","performed_on");--> statement-breakpoint
ALTER TABLE "time_entry" ADD CONSTRAINT "time_entry_owner_check" CHECK (num_nonnulls("time_entry"."case_id", "time_entry"."client_id") = 1);