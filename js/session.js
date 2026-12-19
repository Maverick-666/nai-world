// 海报和主界面共用一次打开记录，保留按浏览器会话计数的规则。
import { CommunityStore, formatCount } from "./community.js?v=5.0.0";
import { setupActivity } from "./activity.js?v=4.3.4";

export const community = new CommunityStore();
export const activity = setupActivity(community.deviceId);
community.init().then(() => {
  const count = document.getElementById("visitCount");
  if (community.visits !== null) count.textContent = formatCount(community.visits);
  else count.parentElement.hidden = true;
});
