// npm run migrate: applies the migrations to DATABASE_URL.
import { migrateDatabaseAt } from "../src/db/migrate";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("npm run migrate needs DATABASE_URL");
  process.exit(1);
}
migrateDatabaseAt(url)
  .then((applied) => {
    console.log(applied.length ? `Applied: ${applied.join(", ")}` : "Nothing to migrate");
    process.exit(0);
  })
  .catch((e) => {
    console.error("Migration failed:", e instanceof Error ? e.message : e);
    process.exit(1);
  });
