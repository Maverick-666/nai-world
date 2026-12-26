// 每次进场景只存一条累计快照。延迟、重发和切后台不会把一局算两次。
export function createBayMetrics(send, species = "octopus") {
  let visit, timer, dirty;
  function flush() {
    clearTimeout(timer);
    timer = null;
    if (!dirty) return;
    dirty = false;
    send({...visit, counts:{...visit.counts}});
  }
  function change() {
    visit.seq++;
    dirty = true;
    timer ??= setTimeout(flush, species === "egg" ? 3000 : 600);
  }
  return {
    flush,
    probe(gl) {
      flush();
      visit = {id:Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-"), gl, ready:false, counts:{}, seq:0};
      change();
    },
    ready(id) {
      if (!visit) return;
      if (id === species) {
        if (visit.ready) return;
        visit.ready = true;
      } else if (!visit.ready || visit.to) {
        if (visit.to === id) return;
        flush();
        visit = null;
        return;
      } else visit.to = id;
      change();
    },
    event(key) {
      if (!visit?.ready || !visit.gl || visit.to) return;
      visit.counts[key] = (visit.counts[key] || 0) + 1;
      change();
    },
    feedback() {
      if (!visit?.to || visit.played) return;
      visit.played = true;
      change();
    },
  };
}
