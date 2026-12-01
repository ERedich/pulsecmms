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
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "../../../src/components/Button";
import { Chip } from "../../../src/components/Chip";
import { ListHeader } from "../../../src/components/ListHeader";
import { ListRow } from "../../../src/components/ListRow";
import { SearchBar } from "../../../src/components/SearchBar";
import { SortMenu } from "../../../src/components/SortMenu";
import { useAuth } from "../../../src/context/AuthContext";
import { useSingleSelection } from "../../../src/hooks/useDoubleTapSelect";
import { matchesAnyField } from "../../../src/lib/search";
import {
  ORDER_STATUS_META,
  ORDER_TYPE_META,
  OrdersApiError,
  deleteOrder,
  formatDateTime,
  listOrders,
  type ManagedOrder,
} from "../../../src/lib/orders";
import { colors } from "../../../src/theme/colors";

type SortColumn =
  | "key"
  | "title"
  | "type"
  | "status"
  | "assetKey"
  | "plannedStart";

const SORT_OPTIONS: Array<{ value: SortColumn; label: string }> = [
  { value: "key", label: "Schlüssel" },
  { value: "title", label: "Bezeichnung" },
  { value: "type", label: "Art" },
  { value: "status", label: "Status" },
  { value: "assetKey", label: "Asset" },
  { value: "plannedStart", label: "Start" },
];

function compareOrders(
  a: ManagedOrder,
  b: ManagedOrder,
  column: SortColumn,
): number {
  switch (column) {
    case "key":
      return a.key.localeCompare(b.key, "de");
    case "title":
      return a.title.localeCompare(b.title, "de");
    case "type":
      return ORDER_TYPE_META[a.type].label.localeCompare(
        ORDER_TYPE_META[b.type].label,
        "de",
      );
    case "status":
      return ORDER_STATUS_META[a.status].label.localeCompare(
        ORDER_STATUS_META[b.status].label,
        "de",
      );
    case "assetKey":
      return a.assetKey.localeCompare(b.assetKey, "de");
    case "plannedStart":
      return a.plannedStart.localeCompare(b.plannedStart);
  }
}

export default function OrdersListScreen() {
  const router = useRouter();
  const { logout } = useAuth();
  const { selectedKey, toggle, clear } = useSingleSelection();
  const [orders, setOrders] = useState<ManagedOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sortColumn, setSortColumn] = useState<SortColumn>("key");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [sortOpen, setSortOpen] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const list = await listOrders();
      setOrders(list);
    } catch (err) {
      setError(
        err instanceof OrdersApiError
          ? err.message
          : "Aufträge konnten nicht geladen werden",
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
    const filtered = orders.filter((item) =>
      matchesAnyField(
        [
          item.key,
          item.title,
          ORDER_TYPE_META[item.type].label,
          ORDER_STATUS_META[item.status].label,
          item.external ? "Extern" : "Intern",
          item.assetKey,
          item.costCenterKey,
          item.departmentKey,
          item.employeeKey,
          item.supplierKey,
          formatDateTime(item.plannedStart),
          formatDateTime(item.plannedEnd),
        ],
        query,
      ),
    );
    return [...filtered].sort((a, b) => {
      const result = compareOrders(a, b, sortColumn);
      return sortDirection === "asc" ? result : -result;
    });
  }, [orders, query, sortColumn, sortDirection]);

  const openEdit = useCallback(
    (key: string) => {
      router.push(`/(app)/order/${encodeURIComponent(key)}`);
    },
    [router],
  );

  const onDelete = useCallback(() => {
    if (!selectedKey) return;
    Alert.alert(
      "Auftrag löschen",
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
                await deleteOrder(selectedKey);
                clear();
                await load();
              } catch (err) {
                setError(
                  err instanceof OrdersApiError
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
        title="Aufträge"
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
              onPress={() => router.push("/(app)/order/new")}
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
              {orders.length === 0
                ? "Noch keine Aufträge vorhanden."
                : "Keine Treffer für die aktuelle Suche."}
            </Text>
          }
          renderItem={({ item }) => {
            const typeMeta = ORDER_TYPE_META[item.type];
            const statusMeta = ORDER_STATUS_META[item.status];
            return (
              <ListRow
                selected={selectedKey === item.key}
                onSelect={() => toggle(item.key)}
                onOpen={() => openEdit(item.key)}
              >
                <View style={styles.rowTop}>
                  <Text style={styles.key}>{item.key}</Text>
                  <Chip
                    label={typeMeta.label}
                    backgroundColor={typeMeta.color}
                    color="#000000"
                  />
                  <Chip
                    label={statusMeta.label}
                    backgroundColor={statusMeta.color}
                    color="#000000"
                  />
                </View>
                <Text style={styles.title} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.meta} numberOfLines={1}>
                  Asset {item.assetKey} · {item.external ? "Extern" : "Intern"} ·{" "}
                  {formatDateTime(item.plannedStart)}
                </Text>
              </ListRow>
            );
          }}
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
  title: {
    fontSize: 15,
    color: colors.onSurface,
  },
  meta: {
    fontSize: 13,
    color: colors.onSurfaceVariant,
  },
});
