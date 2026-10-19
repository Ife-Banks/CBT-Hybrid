CREATE TYPE "public"."release_channel" AS ENUM('stable', 'beta');--> statement-breakpoint
CREATE TYPE "public"."school_server_status" AS ENUM('active', 'revoked');--> statement-breakpoint
CREATE TABLE "activation_codes" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"code_hash" text NOT NULL,
	"school_id" text NOT NULL,
	"device_name" text NOT NULL,
	"replaces_device_id" text,
	"created_by" text,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"used_by_device_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "activation_codes_code_hash_unique" UNIQUE("code_hash")
);
--> statement-breakpoint
CREATE TABLE "device_backups" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"device_id" text NOT NULL,
	"school_id" text NOT NULL,
	"name" text NOT NULL,
	"sha256" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"storage_path" text NOT NULL,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "idx_device_backups_device_name" UNIQUE("device_id","name")
);
--> statement-breakpoint
CREATE TABLE "device_nonces" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"key_id" text NOT NULL,
	"nonce" text NOT NULL,
	"seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "idx_device_nonces_key_nonce" UNIQUE("key_id","nonce")
);
--> statement-breakpoint
CREATE TABLE "school_servers" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"school_id" text NOT NULL,
	"name" text NOT NULL,
	"key_id" text NOT NULL,
	"secret" text NOT NULL,
	"status" "school_server_status" DEFAULT 'active' NOT NULL,
	"machine_id_hash" text,
	"software_version" text,
	"os_version" text,
	"platform" text,
	"arch" text,
	"last_seen_at" timestamp with time zone,
	"cursor" integer,
	"last_backup_at" timestamp with time zone,
	"last_backup_ok" boolean,
	"disk_free_mb" integer,
	"db_size_mb" integer,
	"clock_offset_ms" integer,
	"outbox_pending" integer DEFAULT 0 NOT NULL,
	"outbox_rejected" integer DEFAULT 0 NOT NULL,
	"outbox_oldest_pending_at" timestamp with time zone,
	"open_sittings" jsonb,
	"pin_reset_pending" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "school_servers_key_id_unique" UNIQUE("key_id")
);
--> statement-breakpoint
CREATE TABLE "software_releases" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"version" text NOT NULL,
	"channel" "release_channel" DEFAULT 'stable' NOT NULL,
	"download_url" text NOT NULL,
	"sha256" text NOT NULL,
	"min_supported" text,
	"notes" text,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_by" text,
	CONSTRAINT "idx_software_releases_version_channel" UNIQUE("version","channel")
);
--> statement-breakpoint
ALTER TABLE "activation_codes" ADD CONSTRAINT "activation_codes_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activation_codes" ADD CONSTRAINT "activation_codes_replaces_device_id_school_servers_id_fk" FOREIGN KEY ("replaces_device_id") REFERENCES "public"."school_servers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activation_codes" ADD CONSTRAINT "activation_codes_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activation_codes" ADD CONSTRAINT "activation_codes_used_by_device_id_school_servers_id_fk" FOREIGN KEY ("used_by_device_id") REFERENCES "public"."school_servers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "device_backups" ADD CONSTRAINT "device_backups_device_id_school_servers_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."school_servers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "device_backups" ADD CONSTRAINT "device_backups_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_servers" ADD CONSTRAINT "school_servers_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "software_releases" ADD CONSTRAINT "software_releases_published_by_users_id_fk" FOREIGN KEY ("published_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_activation_codes_school" ON "activation_codes" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "idx_activation_codes_expires" ON "activation_codes" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "idx_device_backups_device_uploaded" ON "device_backups" USING btree ("device_id","uploaded_at");--> statement-breakpoint
CREATE INDEX "idx_device_nonces_seen" ON "device_nonces" USING btree ("seen_at");--> statement-breakpoint
CREATE INDEX "idx_school_servers_school" ON "school_servers" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "idx_school_servers_status" ON "school_servers" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_school_servers_last_seen" ON "school_servers" USING btree ("last_seen_at");