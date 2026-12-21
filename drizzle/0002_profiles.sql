ALTER TABLE team_memberships ADD COLUMN name TEXT;
--> statement-breakpoint
ALTER TABLE team_memberships ADD COLUMN role TEXT;
--> statement-breakpoint
ALTER TABLE couriers ADD COLUMN played INTEGER;
--> statement-breakpoint
UPDATE couriers SET played=seen WHERE played IS NULL;
