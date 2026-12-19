CREATE TABLE team_memberships (
  member TEXT PRIMARY KEY NOT NULL,
  team TEXT NOT NULL,
  picked_at INTEGER NOT NULL
);
--> statement-breakpoint
ALTER TABLE couriers ADD COLUMN member TEXT;
