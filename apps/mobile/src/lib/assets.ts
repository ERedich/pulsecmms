import {
  IconBorderCorners,
  IconBuilding,
  IconComponents,
  IconMapPin,
  IconTool,
} from "@tabler/icons-react-native";
import type { ComponentType } from "react";
import { ApiError, absoluteUrl, authFetch, readApiError } from "./api";

export const ASSET_TYPES = [
  "location",
  "building",
  "area",
  "assembly",
  "maintenance_object",
] as const;

export type AssetType = (typeof ASSET_TYPES)[number];

export type AssetTypeMeta = {
  label: string;
  color: string;
  icon: ComponentType<{ size?: number; strokeWidth?: number; color?: string }>;
};

export const ASSET_TYPE_META: Record<AssetType, AssetTypeMeta> = {
  location: {
    label: "Standort",
    color: "#BFDBFE",
    icon: IconMapPin,
  },
  building: {
    label: "Gebäude",
    color: "#A5F3FC",
    icon: IconBuilding,
  },
  area: {
    label: "Fläche",
    color: "#BBF7D0",
    icon: IconBorderCorners,
  },
  assembly: {
    label: "Baugruppe",
    color: "#FED7AA",
    icon: IconComponents,
  },
  maintenance_object: {
    label: "Instandhaltungsobjekt",
    color: "#FBCFE8",
    icon: IconTool,
  },
};

export const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  location: ASSET_TYPE_META.location.label,
  building: ASSET_TYPE_META.building.label,
  area: ASSET_TYPE_META.area.label,
  assembly: ASSET_TYPE_META.assembly.label,
  maintenance_object: ASSET_TYPE_META.maintenance_object.label,
};

export const ASSET_TYPE_RANK: Record<AssetType, number> = {
  location: 0,
  building: 1,
  area: 2,
  assembly: 3,
  maintenance_object: 4,
};

export function canHostAssetType(
  parentType: AssetType,
  childType: AssetType,
): boolean {
  return ASSET_TYPE_RANK[childType] >= ASSET_TYPE_RANK[parentType];
}

export function parentIsRequired(type: AssetType): boolean {
  return type !== "location";
}

export type ManagedAsset = {
  uid: string;
  key: string;
  type: AssetType;
  parentKey: string | null;
  costCenterKey: string;
  serialNumber: string | null;
  manufacturer: string | null;
  thumbnailUrl: string | null;
};

export type AssetWriteInput = {
  key: string;
  type: AssetType;
  parentKey: string | null;
  costCenterKey: string;
  serialNumber: string;
  manufacturer: string;
};

export class AssetsApiError extends ApiError {
  constructor(message: string, status: number) {
    super(message, status);
    this.name = "AssetsApiError";
  }
}

function withAbsoluteThumbnail(asset: ManagedAsset): ManagedAsset {
  return {
    ...asset,
    thumbnailUrl: absoluteUrl(asset.thumbnailUrl),
  };
}

async function readError(response: Response): Promise<AssetsApiError> {
  const err = await readApiError(response);
  return new AssetsApiError(err.message, err.status);
}

export async function listAssets(): Promise<ManagedAsset[]> {
  const response = await authFetch("/api/assets");
  if (!response.ok) throw await readError(response);
  const list = (await response.json()) as ManagedAsset[];
  return list.map(withAbsoluteThumbnail);
}

export async function getAsset(key: string): Promise<ManagedAsset> {
  const response = await authFetch(`/api/assets/${encodeURIComponent(key)}`);
  if (!response.ok) throw await readError(response);
  return withAbsoluteThumbnail((await response.json()) as ManagedAsset);
}

export async function createAsset(
  input: AssetWriteInput,
): Promise<ManagedAsset> {
  const response = await authFetch("/api/assets", {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (!response.ok) throw await readError(response);
  return withAbsoluteThumbnail((await response.json()) as ManagedAsset);
}

export async function updateAsset(
  currentKey: string,
  input: AssetWriteInput,
): Promise<ManagedAsset> {
  const response = await authFetch(
    `/api/assets/${encodeURIComponent(currentKey)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
  if (!response.ok) throw await readError(response);
  return withAbsoluteThumbnail((await response.json()) as ManagedAsset);
}

export async function deleteAsset(key: string): Promise<void> {
  const response = await authFetch(
    `/api/assets/${encodeURIComponent(key)}`,
    { method: "DELETE" },
  );
  if (!response.ok) throw await readError(response);
}

export function assetTypeLabel(type: AssetType): string {
  return ASSET_TYPE_META[type].label;
}

export function assetTypeMeta(type: AssetType): AssetTypeMeta {
  return ASSET_TYPE_META[type];
}
