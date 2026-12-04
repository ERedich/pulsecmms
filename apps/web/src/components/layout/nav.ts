import type { ElementType } from "react";
import {
  IconBox,
  IconBuilding,
  IconBuildingCommunity,
  IconCash,
  IconClipboardList,
  IconFiles,
  IconIdBadge2,
  IconLayoutColumns,
  IconListTree,
  IconSettings,
  IconTruck,
  IconUsers,
} from "@tabler/icons-react";

export type NavItem = {
  path: string;
  label: string;
  icon: ElementType;
};

export const NAV_ITEMS: NavItem[] = [
  { path: "/sites", label: "Mandanten", icon: IconBuilding },
  { path: "/cost-centers", label: "Kostenstellen", icon: IconCash },
  { path: "/departments", label: "Abteilungen", icon: IconBuildingCommunity },
  { path: "/suppliers", label: "Lieferanten", icon: IconTruck },
  { path: "/assets", label: "Assets", icon: IconBox },
  { path: "/asset-tree", label: "Baumstruktur", icon: IconListTree },
  { path: "/documents", label: "Dokumente", icon: IconFiles },
  { path: "/orders", label: "Aufträge", icon: IconClipboardList },
  { path: "/employees", label: "Mitarbeiter", icon: IconIdBadge2 },
  { path: "/users", label: "Benutzer", icon: IconUsers },
  { path: "/layouts", label: "Layouteditor", icon: IconLayoutColumns },
  { path: "/settings", label: "Einstellungen", icon: IconSettings },
];
