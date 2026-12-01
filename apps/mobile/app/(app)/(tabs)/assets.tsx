import {
  IconPencil,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AssetTypeChip } from "../../../src/components/AssetTypeChip";
import { Button } from "../../../src/components/Button";
import { ListHeader } from "../../../src/components/ListHeader";
import { ListRow } from "../../../src/components/ListRow";
import { SearchBar } from "../../../src/components/SearchBar";
import { SortMenu } from "../../../src/components/SortMenu";
import { useAuth } from "../../../src/context/AuthContext";
import { useSingleSelection } from "../../../src/hooks/useDoubleTapSelect";
import {
  AssetsApiError,
  assetTypeLabel,
  deleteAsset,
  listAssets,
  type ManagedAsset,
} from "../../../src/lib/assets";
import { displayOptional, matchesAnyField } from "../../../src/lib/search";
import { colors } from "../../../src/theme/colors";

type SortColumn =
  | "key"
  | "type"
  | "parentKey"
  | "costCenterKey"
  | "serialNumber"
  | "manufacturer";

const SORT_OPTIONS: Array<{ value: SortColumn; label: string }> = [
  { value: "key", label: "Schlüssel" },
  { value: "type", label: "Typ" },
  { value: "parentKey", label: "Eltern" },
  { value: "costCenterKey", label: "Kostenstelle" },
  { value: "serialNumber", label: "Seriennummer" },
  { value: "manufacturer", label: "Hersteller" },
];

function compareAssets(
  a: ManagedAsset,
  b: ManagedAsset,
  column: SortColumn,
): number {
  switch (column) {
    case "key":
      return a.key.localeCompare(b.key, "de");
    case "type":
      return assetTypeLabel(a.type).localeCompare(assetTypeLabel(b.type), "de");
    case "parentKey":
      return displayOptional(a.parentKey).localeCompare(
        displayOptional(b.parentKey),
        "de",
      );
    case "costCenterKey":
      return a.costCenterKey.localeCompare(b.costCenterKey, "de");
    case "serialNumber":
      return displayOptional(a.serialNumber).localeCompare(
        displayOptional(b.serialNumber),
        "de",
      );
    case "manufacturer":
      return displayOptional(a.manufacturer).localeCompare(
        displayOptional(b.manufacturer),
        "de",
      );
  }
}

export default function AssetsListScreen() {
  const router = useRouter();
  const { logout } = useAuth();
  const { selectedKey, toggle, clear } = useSingleSelection();
  const [assets, setAssets] = useState<ManagedAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sortColumn, setSortColumn] = useState<SortColumn>("key");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [sortOpen, setSortOpen] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const list = await listAssets();
      setAssets(list);
    } catch (err) {
      setError(
        err instanceof AssetsApiError
          ? err.message
          : "Assets konnten nicht geladen werden",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      void load();
    }, [load]),
  );

  const visible = useMemo(() => {
    const filtered = assets.filter((item) =>
      matchesAnyField(
        [
          item.key,
          assetTypeLabel(item.type),
          item.parentKey,
          item.costCenterKey,
          item.serialNumber,
          item.manufacturer,
        ],
        query,
      ),
    );
    const sorted = [...filtered].sort((a, b) => {
      const result = compareAssets(a, b, sortColumn);
      return sortDirection === "asc" ? result : -result;
    });
    return sorted;
  }, [assets, query, sortColumn, sortDirection]);

  const openEdit = useCallback(
    (key: string) => {
      router.push(`/(app)/asset/${encodeURIComponent(key)}`);
    },
    [router],
  );

  const onDelete = useCallback(() => {
    if (!selectedKey) return;
    Alert.alert(
      "Asset löschen",
      `„${selectedKey}“ wirklich löschen?`,
      [
        { text: "Abbrechen", style: "cancel" },
        {
          text: "Löschen",
          style: "destructive",
          onPress: () => {
            void (async () => {
              setError(null);
              try {
                await deleteAsset(selectedKey);
                clear();
                await load();
              } catch (err) {
                setError(
                  err instanceof AssetsApiError
                    ? err.message
                    : "Löschen fehlgeschlagen",
                );
              }
            })();
          },
        },
      ],
    );
  }, [clear, load, selectedKey]);

  const sortLabel =
    SORT_OPTIONS.find((item) => item.value === sortColumn)?.label ?? "Sortieren";

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ListHeader
        title="Assets"
        count={loading ? null : visible.length}
        onLogout={() => {
          void logout();
        }}
        search={<SearchBar value={query} onChangeText={setQuery} />}
        error={error}
        sortLabel={`${sortLabel} ${sortDirection === "asc" ? "↑" : "↓"}`}
        onSortPress={() => setSortOpen(true)}
        actions={
          <>
            <Button
              label="Neu"
              variant="primary"
              icon={<IconPlus size={18} color={colors.onPrimary} />}
              onPress={() => router.push("/(app)/asset/new")}
            />
            <Button
              label="Bearbeiten"
              disabled={!selectedKey}
              icon={<IconPencil size={18} color={colors.onSurface} />}
              onPress={() => {
                if (selectedKey) openEdit(selectedKey);
              }}
            />
            <Button
              label="Löschen"
              variant="destructive"
              disabled={!selectedKey}
              icon={<IconTrash size={18} color={colors.error} />}
              onPress={onDelete}
            />
          </>
        }
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.muted}>Laden…</Text>
        </View>
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(item) => item.key}
          contentContainerStyle={
            visible.length === 0 ? styles.emptyContainer : undefined
          }
          ListEmptyComponent={
            <Text style={styles.muted}>
              {assets.length === 0
                ? "Noch keine Assets vorhanden."
                : "Keine Treffer für die aktuelle Suche."}
            </Text>
          }
          renderItem={({ item }) => (
            <ListRow
              selected={selectedKey === item.key}
              onSelect={() => toggle(item.key)}
              onOpen={() => openEdit(item.key)}
              left={
                item.thumbnailUrl ? (
                  <Image
                    source={{ uri: item.thumbnailUrl }}
                    style={styles.thumb}
                  />
                ) : (
                  <View style={styles.thumbPlaceholder}>
                    <Text style={styles.muted}>—</Text>
                  </View>
                )
              }
            >
              <View style={styles.rowTop}>
                <Text style={styles.key}>{item.key}</Text>
                <AssetTypeChip type={item.type} />
              </View>
              <Text style={styles.meta} numberOfLines={1}>
                Eltern {displayOptional(item.parentKey)} · KS {item.costCenterKey}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                {displayOptional(item.serialNumber)} ·{" "}
                {displayOptional(item.manufacturer)}
              </Text>
            </ListRow>
          )}
        />
      )}

      <SortMenu
        visible={sortOpen}
        options={SORT_OPTIONS}
        active={sortColumn}
        direction={sortDirection}
        onClose={() => setSortOpen(false)}
        onSelect={(column) => {
          if (column === sortColumn) {
            setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
          } else {
            setSortColumn(column);
            setSortDirection("asc");
          }
          setSortOpen(false);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  emptyContainer: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  muted: {
    color: colors.onSurfaceVariant,
    fontSize: 14,
  },
  thumb: {
    width: 40,
    height: 40,
    borderRadius: 4,
    backgroundColor: colors.surfaceContainer,
  },
  thumbPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 4,
    backgroundColor: colors.surfaceContainerLow,
    alignItems: "center",
    justifyContent: "center",
  },
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  key: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.onSurface,
  },
  meta: {
    fontSize: 13,
    color: colors.onSurfaceVariant,
  },
});
