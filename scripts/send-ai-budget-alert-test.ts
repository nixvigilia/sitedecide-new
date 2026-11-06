import { config } from "dotenv";

import { sendAiBudgetAlert } from "../lib/email/send-ai-budget-alert";

config({ path: [".env.local", ".env"], quiet: true });

function readAiChatProvider(): "openai" | "neuralwatt" {
  const value = process.env.AI_PROVIDER?.trim().toLowerCase();
  return value === "neuralwatt" ? "neuralwatt" : "openai";
}

async function main() {
  const result = await sendAiBudgetAlert({
    provider: readAiChatProvider(),
    detail:
      "Setup check: SiteDecide will email this address when chat AI hits quota or billing limits (at most once every 6 hours per server instance).",
    force: true,
  });

  if (result.skipped) {
    console.log("Alert skipped (cooldown).");
    return;
  }

  console.log("AI budget alert email sent.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
