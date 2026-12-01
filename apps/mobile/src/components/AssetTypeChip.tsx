import { assetTypeMeta, type AssetType } from "../lib/assets";
import { Chip } from "./Chip";

export function AssetTypeChip({ type }: { type: AssetType }) {
  const meta = assetTypeMeta(type);
  const Icon = meta.icon;
  return (
    <Chip
      label={meta.label}
      backgroundColor={meta.color}
      color="#000000"
      icon={<Icon size={14} strokeWidth={1.75} color="#000000" />}
    />
  );
}
