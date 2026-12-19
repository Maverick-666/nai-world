// 每次进入或切换只结算一次。首反馈沿用有效玩法判定，独立于每日去重。
export function createLoadMetrics(send, now = () => performance.now()) {
  let attempt, waiting;
  function record(phase, species, elapsed) {
    const bucket = elapsed < 3000 ? "lt3" : elapsed < 10000 ? "lt10" :
      elapsed < 30000 ? "lt30" : elapsed < 60000 ? "lt60" : "ge60";
    send(phase, species, bucket);
  }
  function stop(reason) {
    if (attempt) send(attempt.phase, attempt.species, reason);
    attempt = waiting = null;
  }
  return {
    begin(species, phase, entered) {
      stop("interrupted");
      const start = now();
      if (phase === "enter") {
        if (entered == null) return;
        record("module", species, start - entered);
      }
      attempt = {species, phase, start, entered};
    },
    stop,
    slow() {
      if (!attempt || attempt.warned) return;
      attempt.warned = true;
      send(attempt.phase, attempt.species, "waiting");
    },
    ready() {
      if (!attempt) return;
      const {species, phase, start, entered} = attempt;
      const end = now();
      if (phase === "enter") record("scene", species, end - start);
      record(phase, species, end - (entered ?? start));
      waiting = {species, start:end};
      attempt = null;
    },
    feedback() {
      if (!waiting) return;
      record("feedback", waiting.species, now() - waiting.start);
      waiting = null;
    },
  };
}
