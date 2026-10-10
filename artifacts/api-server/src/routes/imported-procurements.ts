import { and, desc, eq } from 'drizzle-orm';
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
    res.json(ImportProcurementsCsvResponse.parse({ imported: 0, duplicates: preview.duplicates, totalRows: preview.totalRows, issues: preview.issues }));
    return;
  }
  const workspaceId = res.locals.workspaceId as string;
  // One atomic statement; DB uniqueness also protects concurrent imports.
  const saved = preview.rows.length ? await db.insert(importedProcurements)
    .values(preview.rows.map(({ row: _row, ...record }) => ({ ...record, workspaceId, isTest: body.data.isTest })))
    .onConflictDoNothing({ target: [importedProcurements.workspaceId, importedProcurements.sourceKey, importedProcurements.procurementNumber] })
    .returning({ sourceKey: importedProcurements.sourceKey, procurementNumber: importedProcurements.procurementNumber }) : [];
  const inserted = new Set(saved.map((row) => `${row.sourceKey}\0${row.procurementNumber}`));
  const existing = preview.rows.filter((row) => !inserted.has(`${row.sourceKey}\0${row.procurementNumber}`));
  res.json(ImportProcurementsCsvResponse.parse({
    imported: saved.length, duplicates: preview.duplicates + existing.length, totalRows: preview.totalRows,
    issues: [...preview.issues, ...existing.map((row) => ({
      row: row.row, field: 'номер закупки', kind: 'duplicate',
      message: 'Источник и номер уже сохранены в этом рабочем пространстве; запись не изменена.',
    }))],
  }));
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
