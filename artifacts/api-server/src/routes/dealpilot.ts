import { eq } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  db,
  dealpilotCompanyProfiles,
  dealpilotOpportunityEconomics,
  dealpilotOpportunityStates,
} from "@workspace/db";
import {
  GetDealPilotOpportunityEconomicsResponse,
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

router.get("/dealpilot/opportunities/economics", async (_req, res): Promise<void> => {
  const workspaceId = res.locals.workspaceId as string;
  const rows = await db.select().from(dealpilotOpportunityEconomics)
    .where(eq(dealpilotOpportunityEconomics.workspaceId, workspaceId));
  res.json(GetDealPilotOpportunityEconomicsResponse.parse({
    economics: rows.map(serializeEconomics),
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
