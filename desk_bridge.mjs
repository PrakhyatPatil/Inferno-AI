import { readFileSync } from "node:fs";
import { applyAction } from "./desk_state.mjs";

try {
  const { state, action, original } = JSON.parse(readFileSync(0, "utf8"));
  process.stdout.write(JSON.stringify({ ok: true, ...applyAction(state, action, original) }));
} catch (error) {
  process.stdout.write(JSON.stringify({ ok: false, error: error.message }));
}
