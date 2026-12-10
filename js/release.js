export const APP_VERSION = "v4.1.1";
export const RELEASE_ROUND = APP_VERSION.slice(1).split(".").slice(0, 2).join(".");
export const MAX_VOTES_PER_USER = 2;

// 仅当「关于作者 · 反馈」发生变化时更新这个值。
export const FEEDBACK_REVISION = "3.4.0";
export const PERMANENT_SURVEYS = ["source", "device"];
export const ACTIVE_TEMPORARY_SURVEYS = ["content_dir", "difficulty_v3"];
export const SURVEY_RESPONSE_KEYS = {
  source: "nai_world_user_channel_survey_v1",
  device: "nai_world_device_survey_v1",
  content_dir: "nai_world_content_dir_survey_v1",
  difficulty_v3: "nai_world_difficulty_v3_survey_v1",
};
