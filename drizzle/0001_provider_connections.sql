CREATE TABLE "provider_connections" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"label" text NOT NULL,
	"secret_sealed" text NOT NULL,
	"key_hint" text DEFAULT '' NOT NULL,
	"base_url" text,
	"via" text DEFAULT 'api_key' NOT NULL,
	"status" text DEFAULT 'ok' NOT NULL,
	"last_error" text,
	"last_checked_at" timestamp with time zone,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "provider_connections_status" CHECK ("provider_connections"."status" in ('ok','failed')),
	CONSTRAINT "provider_connections_via" CHECK ("provider_connections"."via" in ('api_key','oauth'))
);
--> statement-breakpoint
ALTER TABLE "provider_connections" ADD CONSTRAINT "provider_connections_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "provider_connections_ws_idx" ON "provider_connections" USING btree ("workspace_id");