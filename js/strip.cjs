const fs = require("fs");
const path = require("path");

function walk(dir) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== "node_modules") {
      walk(full);
    } else if (entry.isFile() && full.endsWith(".js")) {
      let raw = fs.readFileSync(full, "utf8");

      // Multi-line console.* entfernen
      raw = raw.replace(
        /^\s*console\.\w+\s*\((?:[^;]|(?:\([^)]*\)))*?\)\s*;?\s*$/gms,
        ""
      );

      fs.writeFileSync(full, raw);
    }
  });
}

walk("./");
console.log("✅ console.* (auch multi-line) entfernt.");
