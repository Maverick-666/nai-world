export const APP_VERSION = "v5.3.0";
// 北京时间。正式发布时换为实际开服时间，图鉴与更新日志共用。
export const OCTOPUS_RELEASE_AT = "2026-12-23T08:16:00+08:00";
export const REMAKE_RELEASE_AT = "2026-12-26T08:16:00+08:00";
export const LIVE_HOST = "nai-world.pages.dev";
export const RELEASE_ROUND = APP_VERSION.slice(1).split(".").slice(0, 2).join(".");
export const MAX_VOTES_PER_USER = 2;

// 发布后已打开的上一补丁页仍按原版本记数，跨小版本不推断兼容。
const previousPatch = APP_VERSION.replace(/\d+$/, n => String(Number(n) - 1));
export function acceptsTelemetry(version) {
  return version === APP_VERSION || (!previousPatch.includes("-") && version === previousPatch);
}

// 仅当「关于作者 · 反馈」发生变化时更新这个值。
export const FEEDBACK_REVISION = "5.3.0";
export const PERMANENT_SURVEYS = ["source", "device"];
export const SURVEY_RESPONSE_KEYS = {
  performance_v51: "nai_world_performance_v51",
  return_v51: "nai_world_return_v51",
  lag_v5: "nai_world_lag_survey_v5",
  laugh_v5: "nai_world_laugh_survey_v5",
  source: "nai_world_user_channel_survey_v1",
  device: "nai_world_device_survey_v1",
  content_dir: "nai_world_content_dir_survey_v1",
  difficulty_v3: "nai_world_difficulty_v3_survey_v1",
};
