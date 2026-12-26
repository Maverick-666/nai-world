// 海报和主界面共用一次打开记录，保留按浏览器会话计数的规则。
import { CommunityStore, formatCount, SPECIES_CATALOG } from "./community.js?v=5.3.0";
import { setupActivity } from "./activity.js?v=5.3.0";
import { APP_VERSION } from "./release.js?v=5.3.0";
import { createBayMetrics } from "./bayMetrics.js";
import { createLoadMetrics } from "./loadMetrics.js";

const device = !matchMedia("(pointer: coarse)").matches ? "desktop" :
  Math.min(screen.width, screen.height) < 640 ? "mobile" : "tablet";
export function sendTiming(phase, species, bucket) {
  if (["localhost","127.0.0.1",""].includes(location.hostname)) return;
  fetch("/api/performance", {
    method:"POST", keepalive:true, headers:{"Content-Type":"application/json"},
    body:JSON.stringify({version:APP_VERSION, device, species, phase, bucket}),
  }).catch(()=>{});
}
const funnelSeen = new Set();
export function funnel(stage, species) {
  if (["localhost","127.0.0.1", ""].includes(location.hostname)) return;
  if (funnelSeen.has(stage)) return;
  funnelSeen.add(stage);
  if (stage === "open") {
    const id = new URLSearchParams(location.search).get("species");
    species = SPECIES_CATALOG.some(s => s.id === id) ? id : "default";
  }
  fetch("/api/funnel", {
    method:"POST", keepalive:true, headers:{"Content-Type":"application/json"},
    body:JSON.stringify({deviceId:community.deviceId,stage,version:APP_VERSION,device,species}),
  }).then(response => {
    if (!response.ok) funnelSeen.delete(stage);
  }).catch(() => funnelSeen.delete(stage));
}
export const loadMetrics = createLoadMetrics(sendTiming);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) loadMetrics.stop("interrupted");
});

export const community = new CommunityStore();
function sendVisit(data) {
  if (["localhost","127.0.0.1",""].includes(location.hostname)) return;
  fetch("/api/bay", {
    method:"POST", keepalive:true, headers:{"Content-Type":"application/json"},
    body:JSON.stringify({...data,deviceId:community.deviceId,version:APP_VERSION,device}),
  }).catch(()=>{});
}
export const bay = createBayMetrics(sendVisit);
export const eggMetrics = createBayMetrics(data => sendVisit({...data,species:"egg"}), "egg");
function flushVisits() { bay.flush(); eggMetrics.flush(); }
window.addEventListener("pagehide", flushVisits);
document.addEventListener("visibilitychange", () => { if (document.hidden) flushVisits(); });
export const activity = setupActivity(
  community.deviceId,
  () => { bay.feedback(); loadMetrics.feedback(); funnel("feedback"); },
  () => funnel("input"),
  () => funnel("open"),
);
community.init().then(() => {
  const count = document.getElementById("visitCount");
  if (community.visits !== null) count.textContent = formatCount(community.visits);
  else count.parentElement.hidden = true;
});
