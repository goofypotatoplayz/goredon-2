CREATE TABLE "owner" (
	"seat" integer PRIMARY KEY DEFAULT 1,
	"key_hash" text NOT NULL,
	"claimed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "owner_only_one" CHECK ("seat" = 1)
);
