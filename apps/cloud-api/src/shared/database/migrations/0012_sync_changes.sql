CREATE TABLE "sync_changes" (
	"id" serial PRIMARY KEY NOT NULL,
	"school_id" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" text NOT NULL,
	"version" integer NOT NULL,
	"payload" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "idx_sync_changes_school_cursor" ON "sync_changes" USING btree ("school_id","id");
--> statement-breakpoint
CREATE INDEX "idx_sync_changes_school_entity" ON "sync_changes" USING btree ("school_id","entity_type","entity_id","version");
--> statement-breakpoint
ALTER TABLE "sync_changes" ADD CONSTRAINT "sync_changes_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;
