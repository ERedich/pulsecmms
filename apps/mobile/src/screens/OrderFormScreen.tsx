import {
  IconCalendar,
  IconClipboardList,
  IconLink,
} from "@tabler/icons-react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "../components/Button";
import { FormScreenHeader } from "../components/FormScreenHeader";
import { FormSection } from "../components/FormSection";
import { MiscSection } from "../components/MiscSection";
import { OrderProcessButtons } from "../components/OrderProcessButtons";
import { SaveButtonGroup } from "../components/SaveButtonGroup";
import { SelectField } from "../components/SelectField";
import { TextField } from "../components/TextField";
import { useAuth } from "../context/AuthContext";
import { listAssets, type ManagedAsset } from "../lib/assets";
import {
  employeeLabel,
  keyNameLabel,
  listCostCenters,
  listDepartments,
  listEmployees,
  listSuppliers,
  type KeyName,
  type ManagedEmployee,
} from "../lib/lookups";
import {
  ORDER_STATUS_META,
  ORDER_TYPES,
  ORDER_TYPE_META,
  OrdersApiError,
  applyOrderStep,
  createOrder,
  fromDateAndTime,
  getOrder,
  peekNextOrderKey,
  toDateValue,
  toTimeValue,
  updateOrder,
  type ManagedOrder,
  type OrderStatus,
  type OrderStep,
  type OrderType,
} from "../lib/orders";
import { colors } from "../theme/colors";

type Mode = "create" | "edit";

function nowDefaults() {
  const now = new Date();
  return {
    date: toDateValue(now),
    time: toTimeValue(now),
  };
}

export function OrderFormScreen({ mode }: { mode: Mode }) {
  const router = useRouter();
  const { user } = useAuth();
  const params = useLocalSearchParams<{ key?: string }>();
  const routeKey = typeof params.key === "string" ? params.key : "";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [originalKey, setOriginalKey] = useState<string | null>(null);
  const [uid, setUid] = useState<string | null>(null);
  const [status, setStatus] = useState<OrderStatus>("open");
  const [allowedSteps, setAllowedSteps] = useState<OrderStep[]>([]);
  const [previewKey, setPreviewKey] = useState("—");

  const [title, setTitle] = useState("");
  const [type, setType] = useState<OrderType>("fault");
  const [external, setExternal] = useState(false);
  const [assetKey, setAssetKey] = useState("");
  const [costCenterKey, setCostCenterKey] = useState("");
  const [departmentKey, setDepartmentKey] = useState("");
  const [employeeKey, setEmployeeKey] = useState("");
  const [supplierKey, setSupplierKey] = useState("");
  const defaults = nowDefaults();
  const [startDate, setStartDate] = useState(defaults.date);
  const [startTime, setStartTime] = useState(defaults.time);
  const [durationHours, setDurationHours] = useState("24");

  const [assets, setAssets] = useState<ManagedAsset[]>([]);
  const [costCenters, setCostCenters] = useState<KeyName[]>([]);
  const [departments, setDepartments] = useState<KeyName[]>([]);
  const [employees, setEmployees] = useState<ManagedEmployee[]>([]);
  const [suppliers, setSuppliers] = useState<KeyName[]>([]);

  const applyOrder = useCallback((order: ManagedOrder) => {
    setOriginalKey(order.key);
    setUid(order.uid);
    setStatus(order.status);
    setAllowedSteps(order.allowedSteps);
    setPreviewKey(order.key);
    setTitle(order.title);
    setType(order.type);
    setExternal(order.external);
    setAssetKey(order.assetKey);
    setCostCenterKey(order.costCenterKey);
    setDepartmentKey(order.departmentKey ?? "");
    setEmployeeKey(order.employeeKey ?? "");
    setSupplierKey(order.supplierKey ?? "");
    setStartDate(toDateValue(order.plannedStart));
    setStartTime(toTimeValue(order.plannedStart));
    setDurationHours(String(order.plannedDurationHours));
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setError(null);
      try {
        const [
          assetList,
          costCenterList,
          departmentList,
          employeeList,
          supplierList,
        ] = await Promise.all([
          listAssets(),
          listCostCenters(),
          listDepartments(),
          listEmployees(),
          listSuppliers(),
        ]);
        if (cancelled) return;
        setAssets(assetList);
        setCostCenters(costCenterList);
        setDepartments(departmentList);
        setEmployees(employeeList);
        setSuppliers(supplierList);

        if (mode === "edit" && routeKey) {
          const order = await getOrder(routeKey);
          if (cancelled) return;
          applyOrder(order);
        } else {
          const nextKey = await peekNextOrderKey();
          if (cancelled) return;
          setPreviewKey(nextKey);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof OrdersApiError
              ? err.message
              : "Formular konnte nicht geladen werden",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applyOrder, mode, routeKey]);

  const plannedEndLabel = useMemo(() => {
    const hours = Number(durationHours);
    if (!startDate || !Number.isFinite(hours) || hours <= 0) return "—";
    const start = new Date(`${startDate}T${startTime || "00:00"}`);
    if (Number.isNaN(start.getTime())) return "—";
    const end = new Date(start.getTime() + hours * 60 * 60 * 1000);
    return end.toLocaleString("de-DE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }, [durationHours, startDate, startTime]);

  const typeOptions = useMemo(
    () =>
      ORDER_TYPES.map((value) => ({
        value,
        label: ORDER_TYPE_META[value].label,
        keywords: [value, ORDER_TYPE_META[value].label],
      })),
    [],
  );

  const assetOptions = useMemo(
    () =>
      assets.map((item) => ({
        value: item.key,
        label: item.key,
        keywords: [item.key, item.costCenterKey],
      })),
    [assets],
  );

  const costCenterOptions = useMemo(
    () =>
      costCenters.map((item) => ({
        value: item.key,
        label: keyNameLabel(item),
        keywords: [item.key, item.name],
      })),
    [costCenters],
  );

  const departmentOptions = useMemo(
    () =>
      departments.map((item) => ({
        value: item.key,
        label: keyNameLabel(item),
        keywords: [item.key, item.name],
      })),
    [departments],
  );

  const employeeOptions = useMemo(
    () =>
      employees.map((item) => ({
        value: item.key,
        label: employeeLabel(item),
        keywords: [item.key, item.firstName, item.lastName],
      })),
    [employees],
  );

  const supplierOptions = useMemo(
    () =>
      suppliers.map((item) => ({
        value: item.key,
        label: keyNameLabel(item),
        keywords: [item.key, item.name],
      })),
    [suppliers],
  );

  const goBack = useCallback(() => {
    router.back();
  }, [router]);

  const save = useCallback(
    async (closeAfter: boolean) => {
      setError(null);
      if (!title.trim()) {
        setError("Bezeichnung ist Pflicht.");
        return;
      }
      if (!assetKey.trim()) {
        setError("Asset ist Pflicht.");
        return;
      }
      if (!costCenterKey.trim()) {
        setError("Kostenstelle ist Pflicht.");
        return;
      }
      const hours = Number(durationHours);
      if (!Number.isFinite(hours) || hours <= 0) {
        setError("Plandauer muss größer als 0 sein.");
        return;
      }
      setSaving(true);
      try {
        const input = {
          title: title.trim(),
          type,
          external,
          assetKey: assetKey.trim(),
          costCenterKey: costCenterKey.trim(),
          employeeKey: employeeKey.trim() || null,
          departmentKey: departmentKey.trim() || null,
          supplierKey: external ? supplierKey.trim() || null : null,
          plannedStart: fromDateAndTime(startDate, startTime),
          plannedDurationHours: hours,
        };
        const saved =
          mode === "create" || !originalKey
            ? await createOrder(input)
            : await updateOrder(originalKey, input);

        applyOrder(saved);

        if (closeAfter) {
          router.back();
        } else if (mode === "create" || routeKey !== saved.key) {
          router.replace(`/(app)/order/${encodeURIComponent(saved.key)}`);
        }
      } catch (err) {
        setError(
          err instanceof OrdersApiError
            ? err.message
            : "Speichern fehlgeschlagen",
        );
      } finally {
        setSaving(false);
      }
    },
    [
      applyOrder,
      assetKey,
      costCenterKey,
      departmentKey,
      durationHours,
      employeeKey,
      external,
      mode,
      originalKey,
      routeKey,
      router,
      startDate,
      startTime,
      supplierKey,
      title,
      type,
    ],
  );

  const onStep = useCallback(
    async (step: OrderStep) => {
      if (!originalKey) return;
      setError(null);
      setSaving(true);
      try {
        const saved = await applyOrderStep(originalKey, step);
        applyOrder(saved);
      } catch (err) {
        setError(
          err instanceof OrdersApiError
            ? err.message
            : "Prozessschritt fehlgeschlagen",
        );
      } finally {
        setSaving(false);
      }
    },
    [applyOrder, originalKey],
  );

  const pageTitle =
    mode === "create" ? "Auftrag anlegen" : "Auftrag bearbeiten";
  const statusMeta = ORDER_STATUS_META[status];

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.muted}>Laden…</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <FormScreenHeader
        title={pageTitle}
        onBack={goBack}
        error={error}
        badge={
          mode === "edit"
            ? { label: statusMeta.label, color: statusMeta.color }
            : null
        }
        actions={
          <>
            <SaveButtonGroup
              saving={saving}
              onSave={() => {
                void save(false);
              }}
              onSaveAndClose={() => {
                void save(true);
              }}
            />
            <Button label="Abbrechen" onPress={goBack} />
            {mode === "edit" ? (
              <OrderProcessButtons
                allowedSteps={allowedSteps}
                disabled={saving}
                onStep={(step) => {
                  void onStep(step);
                }}
              />
            ) : null}
          </>
        }
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.form}
          keyboardShouldPersistTaps="handled"
        >
          <FormSection
            title="Auftrag"
            icon={<IconClipboardList size={18} color={colors.primary} />}
          >
            <TextField
              label="Bezeichnung"
              value={title}
              onChangeText={setTitle}
              required
            />
            <SelectField
              label="Art"
              value={type}
              onChange={(value) => setType(value as OrderType)}
              options={typeOptions}
              required
            />
            <View style={styles.toggleRow} accessibilityRole="radiogroup">
              <Text style={styles.toggleLabel}>Vergabe</Text>
              <View style={styles.toggleGroup}>
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ selected: !external }}
                  onPress={() => {
                    setExternal(false);
                    setSupplierKey("");
                  }}
                  style={[styles.toggle, !external ? styles.toggleActive : null]}
                >
                  <Text
                    style={[
                      styles.toggleText,
                      !external ? styles.toggleTextActive : null,
                    ]}
                  >
                    Intern
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ selected: external }}
                  onPress={() => setExternal(true)}
                  style={[styles.toggle, external ? styles.toggleActive : null]}
                >
                  <Text
                    style={[
                      styles.toggleText,
                      external ? styles.toggleTextActive : null,
                    ]}
                  >
                    Extern
                  </Text>
                </Pressable>
              </View>
            </View>
          </FormSection>

          <FormSection
            title="Zuordnung"
            icon={<IconLink size={18} color={colors.primary} />}
          >
            <SelectField
              label="Asset"
              value={assetKey}
              onChange={(value) => {
                setAssetKey(value);
                const asset = assets.find((item) => item.key === value);
                if (asset) setCostCenterKey(asset.costCenterKey);
              }}
              options={assetOptions}
              required
              emptyText={
                assets.length === 0
                  ? "Keine Assets verfügbar."
                  : "Keine Treffer"
              }
            />
            <SelectField
              label="Kostenstelle"
              value={costCenterKey}
              onChange={setCostCenterKey}
              options={costCenterOptions}
              required
              emptyText={
                costCenters.length === 0
                  ? "Keine Kostenstellen verfügbar."
                  : "Keine Treffer"
              }
            />
            <SelectField
              label="Abteilung"
              value={departmentKey}
              onChange={setDepartmentKey}
              options={departmentOptions}
              allowEmpty
              emptyLabel="—"
            />
            <SelectField
              label="Verantwortlich"
              value={employeeKey}
              onChange={setEmployeeKey}
              options={employeeOptions}
              allowEmpty
              emptyLabel="—"
            />
            {external ? (
              <SelectField
                label="Lieferant"
                value={supplierKey}
                onChange={setSupplierKey}
                options={supplierOptions}
                allowEmpty
                emptyLabel="—"
                emptyText={
                  suppliers.length === 0
                    ? "Keine Lieferanten verfügbar."
                    : "Keine Treffer"
                }
              />
            ) : null}
          </FormSection>

          <FormSection
            title="Termin"
            icon={<IconCalendar size={18} color={colors.primary} />}
          >
            <TextField
              label="Geplanter Start (Datum)"
              value={startDate}
              onChangeText={setStartDate}
              required
              hint="Format JJJJ-MM-TT"
              autoCapitalize="none"
            />
            <TextField
              label="Geplanter Start (Uhrzeit)"
              value={startTime}
              onChangeText={setStartTime}
              required
              hint="Format SS:MM"
              autoCapitalize="none"
            />
            <TextField
              label="Plandauer (Stunden)"
              value={durationHours}
              onChangeText={setDurationHours}
              required
              keyboardType="decimal-pad"
            />
            <TextField
              label="Geplantes Ende"
              value={plannedEndLabel}
              onChangeText={() => undefined}
              readOnly
            />
          </FormSection>

          <MiscSection
            site={user?.primarySite ?? null}
            uid={uid}
            extraFields={
              <TextField
                label="Schlüssel"
                value={previewKey}
                onChangeText={() => undefined}
                readOnly
              />
            }
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  form: {
    paddingHorizontal: 12,
    paddingTop: 24,
    paddingBottom: 40,
    gap: 32,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  muted: {
    color: colors.onSurfaceVariant,
  },
  toggleRow: {
    gap: 8,
  },
  toggleLabel: {
    fontSize: 12,
    color: colors.onSurfaceVariant,
  },
  toggleGroup: {
    flexDirection: "row",
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    borderRadius: 4,
    overflow: "hidden",
  },
  toggle: {
    flex: 1,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
  },
  toggleActive: {
    backgroundColor: colors.primary,
  },
  toggleText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.onSurface,
  },
  toggleTextActive: {
    color: colors.onPrimary,
  },
});
