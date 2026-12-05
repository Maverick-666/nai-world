export const APP_VERSION = "v3.0.1";
export const RELEASE_ROUND = APP_VERSION.slice(1).split(".").slice(0, 2).join(".");
export const MAX_VOTES_PER_USER = 2;

// 仅当「关于作者 · 反馈」发生变化时更新这个值。
export const FEEDBACK_REVISION = "3.0.0";
export const ACTIVE_TEMPORARY_SURVEYS = ["voice", "rework"];
export const SURVEY_RESPONSE_KEYS = {
  source: "nai_world_user_channel_survey_v1",
  voice: "nai_world_voice_survey_v2",
  rework: "nai_world_rework_survey_v1",
};
