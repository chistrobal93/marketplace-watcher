import cron, { type ScheduledTask } from "node-cron";
import { env } from "../config/env";
import { jitter } from "../util/timing";
import { child } from "../logger";

const log = child("scheduler");

/** Lo mínimo que el scheduler necesita saber de una búsqueda. */
export interface Schedulable {
  id: number;
  everyMinutes: number;
}

/** Ejecuta una búsqueda por id. Devuelve cuántas "páginas" consumió (para el presupuesto). */
export type SearchRunner = (searchId: number) => Promise<number>;

/**
 * Scheduler de un solo worker (hay una sola cuenta = un solo navegador, así que
 * nunca corren dos búsquedas en paralelo). Hace tick cada minuto y, si procede,
 * ejecuta UNA búsqueda vencida. Respeta la ventana diurna, el presupuesto diario
 * de páginas y aplica jitter a los intervalos.
 */
export class Scheduler {
  private readonly nextDue = new Map<number, number>();
  private pagesUsedToday = 0;
  private dayStamp = "";
  private running = false;
  private task: ScheduledTask | null = null;

  constructor(
    private readonly getSearches: () => Promise<Schedulable[]>,
    private readonly runner: SearchRunner,
  ) {}

  start(): void {
    this.task = cron.schedule("* * * * *", () => {
      void this.tick();
    });
    log.info(
      { activeHours: `${env.ACTIVE_HOURS_START}-${env.ACTIVE_HOURS_END}`, budget: env.DAILY_PAGE_BUDGET },
      "Scheduler iniciado",
    );
  }

  stop(): void {
    void this.task?.stop();
  }

  private withinActiveHours(d = new Date()): boolean {
    const h = d.getHours();
    return h >= env.ACTIVE_HOURS_START && h < env.ACTIVE_HOURS_END;
  }

  private rollDayIfNeeded(): void {
    const today = new Date().toISOString().slice(0, 10);
    if (today !== this.dayStamp) {
      this.dayStamp = today;
      this.pagesUsedToday = 0;
    }
  }

  private async tick(): Promise<void> {
    if (this.running) return; // no solapar: un solo navegador
    if (!this.withinActiveHours()) return;
    this.rollDayIfNeeded();
    if (this.pagesUsedToday >= env.DAILY_PAGE_BUDGET) return;

    const now = Date.now();
    const searches = await this.getSearches();
    const due = searches.find((s) => now >= (this.nextDue.get(s.id) ?? 0));
    if (!due) return;

    this.running = true;
    this.nextDue.set(due.id, now + jitter(due.everyMinutes * 60_000));
    try {
      const pages = await this.runner(due.id);
      this.pagesUsedToday += pages;
      log.debug({ searchId: due.id, pagesUsedToday: this.pagesUsedToday }, "Búsqueda ejecutada");
    } catch (err) {
      log.error({ err, searchId: due.id }, "Fallo al ejecutar búsqueda");
    } finally {
      this.running = false;
    }
  }
}
