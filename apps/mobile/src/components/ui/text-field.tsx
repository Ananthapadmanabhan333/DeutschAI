import { Eye, EyeOff } from "lucide-react-native";
import { forwardRef, useState } from "react";
import {
  Pressable,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from "react-native";

import { useAppTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

import { Icon } from "./icon";
import { Text } from "./text";

interface TextFieldProps extends TextInputProps {
  label: string;
  hint?: string;
  error?: string;
  /** Adds a show/hide control and hides the text by default. */
  password?: boolean;
}

/** A labelled input. Its hint or error is read out with it, and errors are shown in text. */
export const TextField = forwardRef<TextInputInstance, TextFieldProps>(function TextField(
  { label, hint, error, password, className, ...props },
  ref,
) {
  const { colors } = useAppTheme();
  const [visible, setVisible] = useState(false);
  return (
    <View className="gap-1.5">
      <Text variant="label" className={cn(error && "text-destructive")}>
        {label}
      </Text>
      <View className="justify-center">
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          aria-invalid={Boolean(error)}
          placeholderTextColor={colors.mutedForeground}
          secureTextEntry={password && !visible}
          maxFontSizeMultiplier={1.8}
          className={cn(
            "min-h-12 rounded-md border bg-card px-4 font-sans text-base text-foreground",
            error ? "border-destructive" : "border-input",
            password && "pr-12",
            className,
          )}
          {...props}
        />
        {password && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? "Hide password" : "Show password"}
            onPress={() => setVisible((v) => !v)}
            hitSlop={8}
            className="absolute right-0 h-12 w-12 items-center justify-center"
          >
            <Icon as={visible ? EyeOff : Eye} color="mutedForeground" size={18} />
          </Pressable>
        )}
      </View>
      {error ? (
        <Text variant="caption" className="text-sm text-destructive">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" className="text-sm">
          {hint}
        </Text>
      ) : null}
    </View>
  );
});
