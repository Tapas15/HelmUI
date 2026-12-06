import "dotenv/config";
import { runWorkerOnce } from "./lib/worker.js";

async function main() {
  const once = process.argv.includes("--once");
  const workerId = `worker_${process.pid}`;
  if (once) {
    const r = await runWorkerOnce(workerId);
    console.log(JSON.stringify(r));
    return;
  }
  console.log(`[worker] started ${workerId}`);
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const r = await runWorkerOnce(workerId);
    if (!r) await new Promise((res) => setTimeout(res, 2000));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
