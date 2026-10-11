import { and, desc, eq, sql } from 'drizzle-orm';
import { Router, type IRouter } from 'express';
import { db, importedProcurements, type ImportedProcurementRow } from '@workspace/db';
import {
  GetImportedProcurementsResponse, ImportProcurementsCsvBody, ImportProcurementsCsvResponse,
  UpdateImportedProcurementStateBody, UpdateImportedProcurementStateParams, UpdateImportedProcurementStateResponse,
} from '@workspace/api-zod';
import { parseProcurementCsv } from '@workspace/api-zod/csv';
import { dealpilotWorkspace } from '../middlewares/dealpilot-workspace';

const router: IRouter = Router();
router.use(dealpilotWorkspace);
const serialize = (record: ImportedProcurementRow) => ({ ...record, importedAt: record.importedAt.toISOString() });

router.get('/dealpilot/imported', async (_req, res) => {
  const workspaceId = res.locals.workspaceId as string;
  const records = await db.select().from(importedProcurements)
    .where(eq(importedProcurements.workspaceId, workspaceId))
    .orderBy(desc(importedProcurements.importedAt));
  res.json(GetImportedProcurementsResponse.parse({ opportunities: records.map(serialize) }));
});

router.post('/dealpilot/imported/import', async (req, res) => {
  const body = ImportProcurementsCsvBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: 'Некорректный запрос импорта: нужен CSV и признак тестовых данных.' }); return; }
  const preview = parseProcurementCsv(body.data.csv, { isTest: body.data.isTest, defaultIndustry: body.data.defaultIndustry });
  if (preview.issues.some((issue) => issue.kind === 'error')) {
    res.json(ImportProcurementsCsvResponse.parse({ imported: 0, updated: 0, duplicates: preview.duplicates, totalRows: preview.totalRows, issues: preview.issues }));
    return;
  }
  const workspaceId = res.locals.workspaceId as string;
  const report = await db.transaction(async (tx) => {
    // Serialize imports per workspace, so update counts and provenance checks
    // remain correct even when two tabs submit the same file concurrently.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${workspaceId}))`);
    const existing = await tx.select({
      sourceKey: importedProcurements.sourceKey, procurementNumber: importedProcurements.procurementNumber,
      isTest: importedProcurements.isTest,
    }).from(importedProcurements).where(eq(importedProcurements.workspaceId, workspaceId));
    const known = new Map(existing.map((row) => [`${row.sourceKey}\0${row.procurementNumber}`, row]));
    const conflicts = preview.rows.filter((row) => {
      const old = known.get(`${row.sourceKey}\0${row.procurementNumber}`);
      return old && old.isTest !== body.data.isTest;
    });
    if (conflicts.length) return {
      imported: 0, updated: 0, duplicates: preview.duplicates, totalRows: preview.totalRows,
      issues: [...preview.issues, ...conflicts.map((row) => ({
        row: row.row, field: 'источник данных', kind: 'error' as const,
        message: 'Номер и источник уже сохранены с другим признаком тестовых данных. Изменять происхождение записи импортом нельзя; файл не сохранён.',
      }))],
    };
    if (preview.rows.length) await tx.insert(importedProcurements)
      .values(preview.rows.map(({ row: _row, ...record }) => ({ ...record, workspaceId, isTest: body.data.isTest })))
      .onConflictDoUpdate({
        target: [importedProcurements.workspaceId, importedProcurements.sourceKey, importedProcurements.procurementNumber],
        // Never overwrite IDs, favorites, status, provenance or first import time.
        set: {
          title: sql`excluded.title`, buyer: sql`excluded.buyer`, region: sql`excluded.region`,
          price: sql`excluded.price`, deadline: sql`excluded.deadline`, sourceUrl: sql`excluded.source_url`,
          description: sql`excluded.description`, industry: sql`excluded.industry`,
          platform: sql`coalesce(nullif(excluded.platform, ''), ${importedProcurements.platform})`,
          publicationDate: sql`coalesce(excluded.publication_date, ${importedProcurements.publicationDate})`,
        },
      });
    const updated = preview.rows.filter((row) => known.has(`${row.sourceKey}\0${row.procurementNumber}`)).length;
    return { imported: preview.rows.length - updated, updated, duplicates: preview.duplicates, totalRows: preview.totalRows, issues: preview.issues };
  });
  res.json(ImportProcurementsCsvResponse.parse(report));
});

router.put('/dealpilot/imported/:id/state', async (req, res) => {
  const params = UpdateImportedProcurementStateParams.safeParse(req.params);
  const body = UpdateImportedProcurementStateBody.safeParse(req.body);
  if (!params.success || !body.success) { res.status(400).json({ error: 'Некорректный идентификатор или статус.' }); return; }
  const [saved] = await db.update(importedProcurements).set(body.data)
    .where(and(eq(importedProcurements.id, params.data.id), eq(importedProcurements.workspaceId, res.locals.workspaceId as string))).returning();
  if (!saved) { res.status(404).json({ error: 'Запись не найдена в этом рабочем пространстве.' }); return; }
  res.json(UpdateImportedProcurementStateResponse.parse(serialize(saved)));
});

export default router;
