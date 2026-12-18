import type { AssetVersion, CampaignAsset } from "@prisma/client";

// Audit entries already record the exact edited version, including older campaigns.
export const editHistory = {
  where: { action: "ASSET_EDITED", entityType: "CampaignAsset" },
  select: { entityId: true, details: true },
};

type Asset = CampaignAsset & {
  currentVersion: AssetVersion | null;
  versions: AssetVersion[];
};

export function withEditOrigins<T extends {
  assets: Asset[];
  auditLogs: { entityId: string; details: unknown }[];
}>(brief: T) {
  const { auditLogs, assets, ...rest } = brief;
  const edited = new Set<string>();
  for (const { entityId, details } of auditLogs ?? []) {
    if (details && typeof details === "object" && "versionNumber" in details) {
      edited.add(entityId + ":" + details.versionNumber);
    }
  }
  const annotate = (id: string, v: AssetVersion) => ({
    ...v, manuallyEdited: edited.has(id + ":" + v.versionNumber),
  });
  return {
    ...rest,
    assets: assets.map((asset) => ({
      ...asset,
      currentVersion: asset.currentVersion && annotate(asset.id, asset.currentVersion),
      versions: (asset.versions ?? []).map((v) => annotate(asset.id, v)),
    })),
  };
}

export function versionLabel(version?: { manuallyEdited?: boolean; generatorProvider: string } | null) {
  if (!version) return "Unknown";
  if (version.manuallyEdited) return "Manual edit";
  return version.generatorProvider === "LLM" ? "Gemini AI" : "Template Fallback";
}
