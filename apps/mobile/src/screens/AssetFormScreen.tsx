import { IconBox, IconLink } from "@tabler/icons-react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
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
import { SaveButtonGroup } from "../components/SaveButtonGroup";
import { SelectField } from "../components/SelectField";
import { TextField } from "../components/TextField";
import { useAuth } from "../context/AuthContext";
import {
  ASSET_TYPES,
  ASSET_TYPE_LABELS,
  AssetsApiError,
  canHostAssetType,
  createAsset,
  getAsset,
  listAssets,
  parentIsRequired,
  updateAsset,
  type AssetType,
  type ManagedAsset,
} from "../lib/assets";
import { keyNameLabel, listCostCenters, type KeyName } from "../lib/lookups";
import { colors } from "../theme/colors";

type Mode = "create" | "edit";

export function AssetFormScreen({ mode }: { mode: Mode }) {
  const router = useRouter();
  const { user } = useAuth();
  const params = useLocalSearchParams<{ key?: string }>();
  const routeKey = typeof params.key === "string" ? params.key : "";

  const [loading, setLoading] = useState(mode === "edit");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [originalKey, setOriginalKey] = useState<string | null>(null);
  const [uid, setUid] = useState<string | null>(null);

  const [key, setKey] = useState("");
  const [type, setType] = useState<AssetType>("location");
  const [parentKey, setParentKey] = useState("");
  const [costCenterKey, setCostCenterKey] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [manufacturer, setManufacturer] = useState("");

  const [assetOptions, setAssetOptions] = useState<ManagedAsset[]>([]);
  const [costCenterOptions, setCostCenterOptions] = useState<KeyName[]>([]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setError(null);
      try {
        const [assets, costCenters] = await Promise.all([
          listAssets(),
          listCostCenters(),
        ]);
        if (cancelled) return;
        setAssetOptions(assets);
        setCostCenterOptions(costCenters);

        if (mode === "edit" && routeKey) {
          const asset = await getAsset(routeKey);
          if (cancelled) return;
          setOriginalKey(asset.key);
          setUid(asset.uid);
          setKey(asset.key);
          setType(asset.type);
          setParentKey(asset.parentKey ?? "");
          setCostCenterKey(asset.costCenterKey);
          setSerialNumber(asset.serialNumber ?? "");
          setManufacturer(asset.manufacturer ?? "");
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof AssetsApiError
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
  }, [mode, routeKey]);

  const parentRequired = parentIsRequired(type);

  useEffect(() => {
    setParentKey((current) => {
      if (!current) return current;
      const parent = assetOptions.find((item) => item.key === current);
      if (!parent || !canHostAssetType(parent.type, type)) return "";
      if (originalKey && parent.key === originalKey) return "";
      return current;
    });
  }, [assetOptions, originalKey, type]);

  const typeOptions = useMemo(
    () =>
      ASSET_TYPES.map((value) => ({
        value,
        label: ASSET_TYPE_LABELS[value],
        keywords: [value, ASSET_TYPE_LABELS[value]],
      })),
    [],
  );

  const parentOptions = useMemo(
    () =>
      assetOptions
        .filter((item) => {
          if (originalKey && item.key === originalKey) return false;
          return canHostAssetType(item.type, type);
        })
        .map((item) => ({
          value: item.key,
          label: `${item.key} — ${ASSET_TYPE_LABELS[item.type]}`,
          keywords: [item.key, ASSET_TYPE_LABELS[item.type]],
        })),
    [assetOptions, originalKey, type],
  );

  const costCenterSelectOptions = useMemo(
    () =>
      costCenterOptions.map((item) => ({
        value: item.key,
        label: keyNameLabel(item),
        keywords: [item.key, item.name],
      })),
    [costCenterOptions],
  );

  const goBack = useCallback(() => {
    router.back();
  }, [router]);

  const save = useCallback(
    async (closeAfter: boolean) => {
      setError(null);
      if (!key.trim()) {
        setError("Schlüssel ist Pflicht.");
        return;
      }
      if (!costCenterKey.trim()) {
        setError("Kostenstelle ist Pflicht.");
        return;
      }
      if (parentRequired && !parentKey.trim()) {
        setError("Übergeordnetes Asset ist Pflicht.");
        return;
      }

      setSaving(true);
      try {
        const input = {
          key: key.trim(),
          type,
          parentKey: parentKey.trim() || null,
          costCenterKey: costCenterKey.trim(),
          serialNumber: serialNumber.trim(),
          manufacturer: manufacturer.trim(),
        };
        const saved =
          mode === "create" || !originalKey
            ? await createAsset(input)
            : await updateAsset(originalKey, input);

        setOriginalKey(saved.key);
        setUid(saved.uid);
        setKey(saved.key);
        setType(saved.type);
        setParentKey(saved.parentKey ?? "");
        setCostCenterKey(saved.costCenterKey);
        setSerialNumber(saved.serialNumber ?? "");
        setManufacturer(saved.manufacturer ?? "");

        if (closeAfter) {
          router.back();
        } else if (mode === "create" || routeKey !== saved.key) {
          router.replace(`/(app)/asset/${encodeURIComponent(saved.key)}`);
        }
      } catch (err) {
        setError(
          err instanceof AssetsApiError
            ? err.message
            : "Speichern fehlgeschlagen",
        );
      } finally {
        setSaving(false);
      }
    },
    [
      costCenterKey,
      key,
      manufacturer,
      mode,
      originalKey,
      parentKey,
      parentRequired,
      routeKey,
      router,
      serialNumber,
      type,
    ],
  );

  const pageTitle =
    mode === "create" ? "Asset anlegen" : "Asset bearbeiten";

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
            title="Basis Informationen"
            icon={<IconBox size={18} color={colors.primary} />}
          >
            <TextField
              label="Schlüssel"
              value={key}
              onChangeText={setKey}
              required
            />
            <SelectField
              label="Typ"
              value={type}
              onChange={(value) => setType(value as AssetType)}
              options={typeOptions}
              required
            />
            <TextField
              label="Seriennummer"
              value={serialNumber}
              onChangeText={setSerialNumber}
            />
            <TextField
              label="Hersteller"
              value={manufacturer}
              onChangeText={setManufacturer}
            />
          </FormSection>

          <FormSection
            title="Referenzen"
            icon={<IconLink size={18} color={colors.primary} />}
          >
            <SelectField
              label="Typ"
              value={parentKey}
              onChange={setParentKey}
              options={parentOptions}
              required={parentRequired}
              allowEmpty={!parentRequired}
              emptyLabel="—"
              hint="Übergeordnetes Asset"
              emptyText={
                parentOptions.length === 0
                  ? "Keine passenden Assets verfügbar."
                  : "Keine Treffer"
              }
            />
            <SelectField
              label="Kostenstelle"
              value={costCenterKey}
              onChange={setCostCenterKey}
              options={costCenterSelectOptions}
              required
              emptyText={
                costCenterOptions.length === 0
                  ? "Keine Kostenstellen verfügbar."
                  : "Keine Treffer"
              }
            />
          </FormSection>

          <MiscSection
            site={user?.primarySite ?? null}
            uid={uid}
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
});
