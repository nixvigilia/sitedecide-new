// Local development only: reapplies supabase/migrations after Prisma has
// (re)created the application tables. See docs/database-migrations.md.
// Never point this at staging or production.
import { execSync } from "node:child_process";
import { readdirSync } from "node:fs";

const versions = readdirSync("supabase/migrations")
  .filter((file) => file.endsWith(".sql"))
  .map((file) => file.split("_")[0])
  .sort();

function run(command) {
  console.log(`$ ${command}`);
  execSync(command, { stdio: "inherit" });
}

if (versions.length > 0) {
  // A Prisma reset drops the tables these migrations target, so the local
  // history must be cleared before they can be reapplied.
  run(
    `supabase migration repair --local --status reverted ${versions.join(" ")}`,
  );
}

run("supabase db push --local --include-all");
