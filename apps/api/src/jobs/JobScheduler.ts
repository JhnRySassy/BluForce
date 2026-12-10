import type { Logger } from "../core/logger";

interface Job {
  name: string;
  everyMs: number;
  run: () => Promise<unknown>;
  timer?: NodeJS.Timeout;
  running: boolean;
}

/** Minimal in-process scheduler. Run it on exactly one instance (RUN_JOBS=true); each job never overlaps itself. */
export class JobScheduler {
  private readonly jobs: Job[] = [];
  constructor(private readonly log: Logger) {}
  register(name: string, everyMs: number, run: () => Promise<unknown>): this {
    this.jobs.push({ name, everyMs, run, running: false });
    return this;
  }
  start(): void {
    for (const job of this.jobs) {
      job.timer = setInterval(async () => {
        if (job.running) return;
        job.running = true;
        try {
          await job.run();
        } catch (err) {
          this.log.error({ err, job: job.name }, "job failed");
        } finally {
          job.running = false;
        }
      }, job.everyMs);
      job.timer.unref();
    }
    this.log.info(
      { jobs: this.jobs.map((j) => j.name) },
      "background jobs started",
    );
  }
  stop(): void {
    for (const j of this.jobs) if (j.timer) clearInterval(j.timer);
  }
}
