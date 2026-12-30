const prisma = require('../../backend/src/shared/db/prisma');

// Sole writer of listener_status — the main API only ever reads it (findUnique).
// Called by the phone adapter's heartbeat handler on system:ping / app:started,
// and on a timer by startProcessHeartbeat() below.
async function recordHeartbeat({ provider, deviceId }) {
  await prisma.listenerStatus.upsert({
    where:  { provider },
    update: { lastSeenAt: new Date(), deviceId: deviceId ?? undefined },
    create: { provider, lastSeenAt: new Date(), deviceId: deviceId ?? null },
  });
}

const PROCESS_HEARTBEAT_INTERVAL_MS = 180_000; // well inside the 600s staleness window

// For listeners with no device to ping us (heartbeatKind 'process_ping'). Runs on
// a timer rather than on traffic, so a quiet listener still reports healthy.
function startProcessHeartbeat(provider) {
  const beat = () => recordHeartbeat({ provider }).catch((err) => {
    console.log(`[heartbeat] ${provider} write failed: ${err.message}`);
  });
  setInterval(beat, PROCESS_HEARTBEAT_INTERVAL_MS);
  return beat();
}

module.exports = { recordHeartbeat, startProcessHeartbeat };
