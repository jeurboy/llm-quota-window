function singleFlight(task) {
  let inFlight = null;
  const run = (...args) => {
    if (inFlight) return inFlight;
    inFlight = Promise.resolve()
      .then(() => task(...args))
      .finally(() => { inFlight = null; });
    return inFlight;
  };
  run.pending = () => inFlight;
  return run;
}

module.exports = { singleFlight };
