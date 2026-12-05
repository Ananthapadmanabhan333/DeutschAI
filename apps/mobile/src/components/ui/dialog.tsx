import { Modal, Pressable, View } from "react-native";

import { Button } from "./button";
import { Text } from "./text";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** A modal that asks before an action that can't be taken back. Back and the scrim cancel. */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  destructive,
  loading,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
      statusBarTranslucent
    >
      <View className="flex-1 justify-center px-6">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cancel"
          onPress={onCancel}
          className="absolute inset-0 bg-black/55"
        />
        <View
          accessibilityViewIsModal
          className="gap-4 rounded-xl border border-border bg-popover p-6"
        >
          <Text variant="heading" className="text-popover-foreground">
            {title}
          </Text>
          <Text variant="muted" className="text-base">
            {description}
          </Text>
          <View className="flex-row justify-end gap-2 pt-2">
            <Button label="Cancel" variant="ghost" onPress={onCancel} />
            <Button
              label={confirmLabel}
              variant={destructive ? "destructive" : "primary"}
              onPress={onConfirm}
              loading={loading}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
