import { playerScope } from "./player.js";
import { jsonResponse } from "./_shared.js";

const CHOICES = ["animals", "cross_quest", "other_series", "rework_old"];

function responsePrefix(request) {
  const isProduction = playerScope(request) === "prod";
  return isProduction ? "content_dir_survey_v1:" : "content_dir_survey_preview_v1:";
}

export async function readContentDirSurvey(kv, request) {
  const counts = Object.fromEntries(CHOICES.map((c) => [c, 0]));
  if (!kv) return { counts };

  const prefix = responsePrefix(request);
  let cursor;
  do {
    const page = await kv.list({ prefix, cursor });
    for (const { metadata } of page.keys) {
      if (CHOICES.includes(metadata?.choice)) counts[metadata.choice]++;
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);

  return { counts };
}

export async function onRequestPost() {
  return jsonResponse({ error: "survey_archived" }, 410);
}
