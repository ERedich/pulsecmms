import { IconCheck, IconCopy, IconDots } from "@tabler/icons-react-native";
import * as Clipboard from "expo-clipboard";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { SiteRef } from "../lib/auth";
import { tokenTone } from "../lib/tokenTone";
import { colors } from "../theme/colors";
import { FormSection } from "./FormSection";
import { TextField } from "./TextField";

type MiscSectionProps = {
  site: Pick<SiteRef, "key" | "colorCode"> | null;
  uid: string | null;
  extraFields?: ReactNode;
};

export function MiscSection({ site, uid, extraFields }: MiscSectionProps) {
  const [copied, setCopied] = useState(false);
  const tone = site ? tokenTone(site.colorCode) : null;

  return (
    <FormSection
      title="Sonstiges"
      icon={<IconDots size={18} color={colors.primary} />}
      defaultOpen={false}
    >
      {extraFields}
      {site ? (
        <View style={styles.siteWrap}>
          <Text style={styles.siteLabel}>Mandant</Text>
          <View
            style={[
              styles.token,
              tone
                ? { backgroundColor: tone.backgroundColor }
                : { backgroundColor: colors.surfaceContainerHigh },
            ]}
          >
            <Text
              style={[
                styles.tokenText,
                tone ? { color: tone.color } : { color: colors.onSurface },
              ]}
            >
              {site.key}
            </Text>
          </View>
        </View>
      ) : null}
      <TextField
        label="GUID"
        value={uid ?? "—"}
        onChangeText={() => undefined}
        readOnly
        rightAdornment={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="GUID kopieren"
            disabled={!uid}
            onPress={async () => {
              if (!uid) return;
              await Clipboard.setStringAsync(uid);
              setCopied(true);
              setTimeout(() => setCopied(false), 1200);
            }}
            hitSlop={8}
            style={!uid ? styles.copyDisabled : undefined}
          >
            {copied ? (
              <IconCheck size={18} color={colors.primary} />
            ) : (
              <IconCopy size={18} color={colors.onSurfaceVariant} />
            )}
          </Pressable>
        }
      />
    </FormSection>
  );
}

const styles = StyleSheet.create({
  siteWrap: {
    gap: 6,
  },
  siteLabel: {
    fontSize: 12,
    color: colors.onSurfaceVariant,
  },
  token: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  tokenText: {
    fontSize: 14,
    fontWeight: "600",
  },
  copyDisabled: {
    opacity: 0.4,
  },
});
