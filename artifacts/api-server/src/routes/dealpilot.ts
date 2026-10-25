import { and, asc, eq } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  db,
  dealpilotCompanyProfiles,
  dealpilotEconomicsScenarios,
  dealpilotOpportunityRiskChecklists,
  dealpilotOpportunityEconomics,
  dealpilotOpportunityStates,
} from "@workspace/db";
import {
  GetDealPilotEconomicsScenariosParams,
  GetDealPilotEconomicsScenariosResponse,
  GetDealPilotOpportunityRiskChecklistParams,
  GetDealPilotOpportunityRiskChecklistResponse,
  GetDealPilotOpportunityEconomicsResponse,
  SaveDealPilotEconomicsScenarioBody,
  SaveDealPilotEconomicsScenarioParams,
  SaveDealPilotEconomicsScenarioResponse,
  SaveDealPilotOpportunityRiskChecklistBody,
  SaveDealPilotOpportunityRiskChecklistParams,
  SaveDealPilotOpportunityRiskChecklistResponse,
  GetDealPilotWorkspaceResponse,
  SaveDealPilotOpportunityEconomicsBody,
  SaveDealPilotOpportunityEconomicsParams,
  SaveDealPilotOpportunityEconomicsResponse,
  SaveDealPilotProfileBody,
  SaveDealPilotProfileResponse,
  UpdateDealPilotOpportunityBody,
  UpdateDealPilotOpportunityParams,
  UpdateDealPilotOpportunityResponse,
} from "@workspace/api-zod";
import { dealpilotWorkspace } from "../middlewares/dealpilot-workspace";

const router: IRouter = Router();

router.use(dealpilotWorkspace);

const serializeEconomics = (row: typeof dealpilotOpportunityEconomics.$inferSelect) => ({
  ...row,
  initialPrice: row.initialPrice === null ? null : Number(row.initialPrice),
  productCost: row.productCost === null ? null : Number(row.productCost),
  logistics: row.logistics === null ? null : Number(row.logistics),
  installation: row.installation === null ? null : Number(row.installation),
  bankGuarantee: row.bankGuarantee === null ? null : Number(row.bankGuarantee),
  otherCosts: row.otherCosts === null ? null : Number(row.otherCosts),
  plannedDiscountPercent: Number(row.plannedDiscountPercent),
  updatedAt: row.updatedAt.toISOString(),
});

const serializeEconomicsScenario = (row: typeof dealpilotEconomicsScenarios.$inferSelect) => ({
  ...row,
  discountPercent: Number(row.discountPercent),
  minimumSalesMarginPercent: row.minimumSalesMarginPercent === null ? null : Number(row.minimumSalesMarginPercent),
  initialPrice: Number(row.initialPrice),
  productCost: Number(row.productCost),
  logistics: Number(row.logistics),
  installation: Number(row.installation),
  bankGuarantee: Number(row.bankGuarantee),
  otherCosts: Number(row.otherCosts),
  createdAt: row.createdAt.toISOString(),
});

router.get("/dealpilot/opportunities/economics", async (_req, res): Promise<void> => {
  const workspaceId = res.locals.workspaceId as string;
  const rows = await db.select().from(dealpilotOpportunityEconomics)
    .where(eq(dealpilotOpportunityEconomics.workspaceId, workspaceId));
  res.json(GetDealPilotOpportunityEconomicsResponse.parse({
    economics: rows.map(serializeEconomics),
  }));
});

router.get("/dealpilot/opportunities/:opportunityId/economics-scenarios", async (req, res): Promise<void> => {
  const params = GetDealPilotEconomicsScenariosParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Некорректный идентификатор закупки." });
    return;
  }
  const rows = await db.select().from(dealpilotEconomicsScenarios)
    .where(and(
      eq(dealpilotEconomicsScenarios.workspaceId, res.locals.workspaceId as string),
      eq(dealpilotEconomicsScenarios.opportunityId, params.data.opportunityId),
    ))
    .orderBy(asc(dealpilotEconomicsScenarios.createdAt));
  res.json(GetDealPilotEconomicsScenariosResponse.parse({
    scenarios: rows.map(serializeEconomicsScenario),
  }));
});

router.post("/dealpilot/opportunities/:opportunityId/economics-scenarios", async (req, res): Promise<void> => {
  const params = SaveDealPilotEconomicsScenarioParams.safeParse(req.params);
  const parsed = SaveDealPilotEconomicsScenarioBody.safeParse(req.body);
  if (!params.success || !parsed.success) {
    res.status(400).json({ error: "Некорректный идентификатор закупки или параметры сценария." });
    return;
  }
  const workspaceId = res.locals.workspaceId as string;
  const [base] = await db.select().from(dealpilotOpportunityEconomics)
    .where(and(
      eq(dealpilotOpportunityEconomics.workspaceId, workspaceId),
      eq(dealpilotOpportunityEconomics.opportunityId, params.data.opportunityId),
    ));
  const costs = base && [base.productCost, base.logistics, base.installation, base.bankGuarantee, base.otherCosts];
  if (!base || base.initialPrice === null || base.initialPrice <= 0 || !costs || costs.some((value) => value === null)) {
    res.status(409).json({ error: "Сначала сохраните цену больше нуля и все расходы в разделе «Экономика закупки»." });
    return;
  }
  const [saved] = await db.insert(dealpilotEconomicsScenarios)
    .values({
      workspaceId,
      opportunityId: params.data.opportunityId,
      discountPercent: parsed.data.discountPercent,
      minimumSalesMarginPercent: parsed.data.minimumSalesMarginPercent,
      initialPrice: base.initialPrice,
      productCost: base.productCost!,
      logistics: base.logistics!,
      installation: base.installation!,
      bankGuarantee: base.bankGuarantee!,
      otherCosts: base.otherCosts!,
    })
    .returning();
  res.status(201).json(SaveDealPilotEconomicsScenarioResponse.parse(serializeEconomicsScenario(saved!)));
});

router.get("/dealpilot/opportunities/:opportunityId/risk-checklist", async (req, res): Promise<void> => {
  const params = GetDealPilotOpportunityRiskChecklistParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Некорректный идентификатор закупки." });
    return;
  }
  const [saved] = await db.select().from(dealpilotOpportunityRiskChecklists)
    .where(and(
      eq(dealpilotOpportunityRiskChecklists.workspaceId, res.locals.workspaceId as string),
      eq(dealpilotOpportunityRiskChecklists.opportunityId, params.data.opportunityId),
    ));
  res.json(GetDealPilotOpportunityRiskChecklistResponse.parse({
    opportunityId: params.data.opportunityId,
    checkedItemIds: saved?.checkedItemIds ?? [],
    updatedAt: saved?.updatedAt.toISOString() ?? null,
  }));
});

router.put("/dealpilot/opportunities/:opportunityId/risk-checklist", async (req, res): Promise<void> => {
  const params = SaveDealPilotOpportunityRiskChecklistParams.safeParse(req.params);
  const parsed = SaveDealPilotOpportunityRiskChecklistBody.safeParse(req.body);
  if (!params.success || !parsed.success) {
    res.status(400).json({ error: "Некорректный идентификатор закупки или пункт чек-листа." });
    return;
  }
  const [saved] = await db.insert(dealpilotOpportunityRiskChecklists)
    .values({
      workspaceId: res.locals.workspaceId as string,
      opportunityId: params.data.opportunityId,
      checkedItemIds: [...new Set(parsed.data.checkedItemIds)],
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [dealpilotOpportunityRiskChecklists.workspaceId, dealpilotOpportunityRiskChecklists.opportunityId],
      set: {
        checkedItemIds: [...new Set(parsed.data.checkedItemIds)],
        updatedAt: new Date(),
      },
    })
    .returning();
  res.json(SaveDealPilotOpportunityRiskChecklistResponse.parse({
    opportunityId: saved!.opportunityId,
    checkedItemIds: saved!.checkedItemIds,
    updatedAt: saved!.updatedAt.toISOString(),
  }));
});

router.put("/dealpilot/opportunities/:opportunityId/economics", async (req, res): Promise<void> => {
  const params = SaveDealPilotOpportunityEconomicsParams.safeParse(req.params);
  const parsed = SaveDealPilotOpportunityEconomicsBody.safeParse(req.body);
  if (!params.success || !parsed.success) {
    res.status(400).json({ error: "Некорректный идентификатор закупки или значения экономики." });
    return;
  }
  const workspaceId = res.locals.workspaceId as string;
  const [saved] = await db.insert(dealpilotOpportunityEconomics)
    .values({
      workspaceId,
      opportunityId: params.data.opportunityId,
      ...parsed.data,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [dealpilotOpportunityEconomics.workspaceId, dealpilotOpportunityEconomics.opportunityId],
      set: { ...parsed.data, updatedAt: new Date() },
    })
    .returning();
  res.json(SaveDealPilotOpportunityEconomicsResponse.parse(serializeEconomics(saved!)));
});

router.get("/dealpilot/workspace", async (_req, res): Promise<void> => {
  const workspaceId = res.locals.workspaceId as string;
  const [profile] = await db
    .select()
    .from(dealpilotCompanyProfiles)
    .where(eq(dealpilotCompanyProfiles.workspaceId, workspaceId));
  const states = await db
    .select()
    .from(dealpilotOpportunityStates)
    .where(eq(dealpilotOpportunityStates.workspaceId, workspaceId));

  const response = GetDealPilotWorkspaceResponse.parse({
    profile: profile
      ? { ...profile, updatedAt: profile.updatedAt.toISOString() }
      : null,
    states: states.map((state) => ({
      ...state,
      updatedAt: state.updatedAt.toISOString(),
    })),
  });

  res.json(response);
});

router.put("/dealpilot/profile", async (req, res): Promise<void> => {
  const parsed = SaveDealPilotProfileBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  if (parsed.data.minBudgetRub > parsed.data.maxBudgetRub) {
    res.status(400).json({ error: "Минимальный бюджет не может превышать максимальный" });
    return;
  }
  if (!parsed.data.companyName.trim() || !parsed.data.industry.trim()) {
    res.status(400).json({ error: "Укажите название компании и отрасль" });
    return;
  }

  const workspaceId = res.locals.workspaceId as string;
  const [saved] = await db
    .insert(dealpilotCompanyProfiles)
    .values({ ...parsed.data, workspaceId, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: dealpilotCompanyProfiles.workspaceId,
      set: { ...parsed.data, updatedAt: new Date() },
    })
    .returning();

  const response = SaveDealPilotProfileResponse.parse({
    ...saved,
    updatedAt: saved.updatedAt.toISOString(),
  });
  res.json(response);
});

router.put(
  "/dealpilot/opportunities/:opportunityId",
  async (req, res): Promise<void> => {
    const params = UpdateDealPilotOpportunityParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const parsed = UpdateDealPilotOpportunityBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }

    const workspaceId = res.locals.workspaceId as string;
    const [saved] = await db
      .insert(dealpilotOpportunityStates)
      .values({
        workspaceId,
        opportunityId: params.data.opportunityId,
        ...parsed.data,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [
          dealpilotOpportunityStates.workspaceId,
          dealpilotOpportunityStates.opportunityId,
        ],
        set: { ...parsed.data, updatedAt: new Date() },
      })
      .returning();

    const response = UpdateDealPilotOpportunityResponse.parse({
      ...saved,
      updatedAt: saved.updatedAt.toISOString(),
    });
    res.json(response);
  },
);

export default router;
