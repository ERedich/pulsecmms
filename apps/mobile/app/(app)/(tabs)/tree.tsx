import {
  IconChevronDown,
  IconChevronRight,
  IconFold,
  IconFoldDown,
  IconPencil,
} from "@tabler/icons-react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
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
import { useAuth } from "../../../src/context/AuthContext";
import { useSingleSelection } from "../../../src/hooks/useDoubleTapSelect";
import {
  AssetsApiError,
  assetTypeLabel,
  listAssets,
  type ManagedAsset,
} from "../../../src/lib/assets";
import {
  buildAssetTree,
  collectExpandableKeys,
  collectForcedExpandKeys,
  filterAssetTree,
  flattenVisibleRows,
} from "../../../src/lib/assetTree";
import { displayOptional, matchesAnyField } from "../../../src/lib/search";
import { colors } from "../../../src/theme/colors";

function compareByKey(a: ManagedAsset, b: ManagedAsset): number {
  return a.key.localeCompare(b.key, "de");
}

export default function TreeScreen() {
  const router = useRouter();
  const { logout } = useAuth();
  const { selectedKey, toggle } = useSingleSelection();
  const [assets, setAssets] = useState<ManagedAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    setError(null);
    try {
      const list = await listAssets();
      setAssets(list);
      const tree = buildAssetTree(list, compareByKey);
      setExpandedKeys(new Set(collectExpandableKeys(tree)));
    } catch (err) {
      setError(
        err instanceof AssetsApiError
          ? err.message
          : "Baum konnte nicht geladen werden",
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

  const filteredTree = useMemo(() => {
    const tree = buildAssetTree(assets, compareByKey);
    if (!query.trim()) return tree;
    return filterAssetTree(tree, (asset) =>
      matchesAnyField(
        [
          asset.key,
          assetTypeLabel(asset.type),
          asset.parentKey,
          asset.costCenterKey,
          asset.serialNumber,
          asset.manufacturer,
        ],
        query,
      ),
    );
  }, [assets, query]);

  const effectiveExpanded = useMemo(() => {
    if (!query.trim()) return expandedKeys;
    const forced = collectForcedExpandKeys(filteredTree);
    return new Set([...expandedKeys, ...forced]);
  }, [expandedKeys, filteredTree, query]);

  const visibleRows = useMemo(
    () => flattenVisibleRows(filteredTree, effectiveExpanded),
    [filteredTree, effectiveExpanded],
  );

  const expandAll = useCallback(() => {
    const tree = buildAssetTree(assets, compareByKey);
    setExpandedKeys(new Set(collectExpandableKeys(tree)));
  }, [assets]);

  const collapseAll = useCallback(() => {
    setExpandedKeys(new Set());
  }, []);

  const toggleExpand = useCallback((key: string) => {
    setExpandedKeys((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const openEdit = useCallback(
    (key: string) => {
      router.push(`/(app)/asset/${encodeURIComponent(key)}`);
    },
    [router],
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ListHeader
        title="Baumstruktur"
        count={loading ? null : visibleRows.length}
        onLogout={() => {
          void logout();
        }}
        search={<SearchBar value={query} onChangeText={setQuery} />}
        error={error}
        actions={
          <>
            <Button
              label="Aufklappen"
              disabled={loading || assets.length === 0}
              icon={<IconFoldDown size={18} color={colors.onSurface} />}
              onPress={expandAll}
            />
            <Button
              label="Zuklappen"
              disabled={loading || assets.length === 0}
              icon={<IconFold size={18} color={colors.onSurface} />}
              onPress={collapseAll}
            />
            <Button
              label="Bearbeiten"
              disabled={!selectedKey}
              icon={<IconPencil size={18} color={colors.onSurface} />}
              onPress={() => {
                if (selectedKey) openEdit(selectedKey);
              }}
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
          data={visibleRows}
          keyExtractor={(item) => item.asset.key}
          contentContainerStyle={
            visibleRows.length === 0 ? styles.emptyContainer : undefined
          }
          ListEmptyComponent={
            <Text style={styles.muted}>
              {assets.length === 0
                ? "Noch keine Assets vorhanden."
                : "Keine Treffer für die aktuelle Suche."}
            </Text>
          }
          renderItem={({ item }) => {
            const { asset, depth, hasChildren } = item;
            const expanded = effectiveExpanded.has(asset.key);
            return (
              <ListRow
                selected={selectedKey === asset.key}
                onSelect={() => toggle(asset.key)}
                onOpen={() => openEdit(asset.key)}
                style={{ paddingLeft: 12 + depth * 16 }}
                left={
                  <View style={styles.leftCluster}>
                    {hasChildren ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={
                          expanded ? "Zuklappen" : "Aufklappen"
                        }
                        onPress={() => toggleExpand(asset.key)}
                        hitSlop={8}
                        style={styles.chevron}
                      >
                        {expanded ? (
                          <IconChevronDown
                            size={18}
                            color={colors.onSurfaceVariant}
                          />
                        ) : (
                          <IconChevronRight
                            size={18}
                            color={colors.onSurfaceVariant}
                          />
                        )}
                      </Pressable>
                    ) : (
                      <View style={styles.chevronSpacer} />
                    )}
                    {asset.thumbnailUrl ? (
                      <Image
                        source={{ uri: asset.thumbnailUrl }}
                        style={styles.thumb}
                      />
                    ) : (
                      <View style={styles.thumbPlaceholder}>
                        <Text style={styles.muted}>—</Text>
                      </View>
                    )}
                  </View>
                }
              >
                <View style={styles.rowTop}>
                  <Text style={styles.key}>{asset.key}</Text>
                  <AssetTypeChip type={asset.type} />
                </View>
                <Text style={styles.meta} numberOfLines={1}>
                  KS {asset.costCenterKey} ·{" "}
                  {displayOptional(asset.serialNumber)}
                </Text>
              </ListRow>
            );
          }}
        />
      )}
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
  leftCluster: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  chevron: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  chevronSpacer: {
    width: 24,
  },
  thumb: {
    width: 32,
    height: 32,
    borderRadius: 4,
    backgroundColor: colors.surfaceContainer,
  },
  thumbPlaceholder: {
    width: 32,
    height: 32,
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
