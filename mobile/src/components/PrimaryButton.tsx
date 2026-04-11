import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { colors } from "../theme";

type Props = Omit<PressableProps, "style"> & {
  title: string;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function PrimaryButton({ title, loading, disabled, style, ...rest }: Props) {
  const dim = Boolean(disabled || loading);
  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.btn,
        dim && styles.btnDim,
        pressed && !dim && styles.btnPressed,
        style,
      ]}
      disabled={dim}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={colors.text} />
      ) : (
        <Text style={styles.label}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  btnDim: { opacity: 0.55 },
  btnPressed: { backgroundColor: colors.primaryDark },
  label: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "600",
  },
});
