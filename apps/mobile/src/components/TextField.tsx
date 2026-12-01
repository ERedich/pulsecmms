import { useState, type ReactNode } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { colors } from "../theme/colors";

type TextFieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  required?: boolean;
  hint?: string;
  readOnly?: boolean;
  secureTextEntry?: boolean;
  keyboardType?: TextInputProps["keyboardType"];
  autoCapitalize?: TextInputProps["autoCapitalize"];
  autoCorrect?: boolean;
  multiline?: boolean;
  rightAdornment?: ReactNode;
};

export function TextField({
  label,
  value,
  onChangeText,
  required = false,
  hint,
  readOnly = false,
  secureTextEntry,
  keyboardType,
  autoCapitalize = "none",
  autoCorrect = false,
  multiline = false,
  rightAdornment,
}: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const floated = focused || value.length > 0;

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.field,
          readOnly ? styles.readOnly : null,
          required && !readOnly ? styles.required : null,
          focused && !readOnly ? styles.focused : null,
        ]}
      >
        <Text
          style={[
            styles.label,
            floated ? styles.labelFloated : styles.labelInside,
            required && !readOnly ? styles.labelRequired : null,
          ]}
        >
          {label}
          {required && !readOnly ? " *" : ""}
        </Text>
        {readOnly ? (
          <Text style={styles.readOnlyValue} numberOfLines={1}>
            {value || "—"}
          </Text>
        ) : (
          <TextInput
            value={value}
            onChangeText={onChangeText}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            secureTextEntry={secureTextEntry}
            keyboardType={keyboardType}
            autoCapitalize={autoCapitalize}
            autoCorrect={autoCorrect}
            multiline={multiline}
            style={[styles.input, multiline ? styles.multiline : null]}
          />
        )}
        {rightAdornment ? (
          <View style={styles.adornment}>{rightAdornment}</View>
        ) : null}
      </View>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 4,
  },
  field: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    borderRadius: 4,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingTop: 18,
    paddingBottom: 8,
    justifyContent: "center",
  },
  readOnly: {
    backgroundColor: colors.surfaceContainerLow,
  },
  required: {
    borderColor: "rgba(186, 26, 26, 0.6)",
  },
  focused: {
    borderColor: colors.primary,
  },
  label: {
    position: "absolute",
    left: 12,
    color: colors.onSurfaceVariant,
  },
  labelInside: {
    top: 16,
    fontSize: 16,
  },
  labelFloated: {
    top: 6,
    fontSize: 12,
  },
  labelRequired: {
    color: colors.error,
  },
  input: {
    fontSize: 16,
    color: colors.onSurface,
    padding: 0,
    margin: 0,
  },
  multiline: {
    minHeight: 72,
    textAlignVertical: "top",
  },
  readOnlyValue: {
    fontSize: 16,
    color: colors.onSurface,
  },
  adornment: {
    position: "absolute",
    right: 8,
    top: 0,
    bottom: 0,
    justifyContent: "center",
  },
  hint: {
    fontSize: 12,
    color: colors.onSurfaceVariant,
  },
});
