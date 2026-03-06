import React from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";

import { Box } from "@/components/ui/box";
import { Text } from "@/components/ui/text";
import { tailwindColors } from "@/constants/Colors";
import type { ShareSendState } from "@/hooks/useShareContentSend";

type Props = {
  state: ShareSendState;
  errorMessage: string | null;
  canRetry: boolean;
  onRetry: () => void;
  onCancel: () => void;
};

export const ShareSendOverlay: React.FC<Props> = ({
  state,
  errorMessage,
  canRetry,
  onRetry,
  onCancel,
}) => {
  const { t } = useTranslation("project");
  const { t: tCommon } = useTranslation("common");

  if (state === "idle" || state === "success") {
    return null;
  }

  return (
    <View style={styles.overlay}>
      {state === "sending" && (
        <Box className="items-center gap-3 p-6 bg-background-0 rounded-2xl">
          <ActivityIndicator size="large" />
          <Text size="lg" className="font-semibold text-primary-500">
            {t("shareIntake.sending", {
              defaultValue: "Sending...",
            })}
          </Text>
        </Box>
      )}

      {state === "error" && (
        <Box className="items-center gap-4 p-6 bg-background-0 rounded-2xl mx-6">
          <Text size="lg" className="font-semibold text-error-500">
            {t("shareIntake.failedToSend", {
              defaultValue: "Failed to send",
            })}
          </Text>
          {errorMessage && (
            <Text
              size="sm"
              className="text-primary-200 text-center"
              numberOfLines={2}
            >
              {errorMessage}
            </Text>
          )}
          <Box className="flex-row gap-3 mt-2">
            <TouchableOpacity onPress={onCancel} style={styles.cancelButton}>
              <Text className="text-primary-300 font-semibold">
                {tCommon("actions.cancel", {
                  defaultValue: "Cancel",
                })}
              </Text>
            </TouchableOpacity>
            {canRetry && (
              <TouchableOpacity onPress={onRetry} style={styles.retryButton}>
                <Text className="text-white font-semibold">
                  {tCommon("actions.retry", {
                    defaultValue: "Retry",
                  })}
                </Text>
              </TouchableOpacity>
            )}
          </Box>
        </Box>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 100,
  },
  cancelButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: tailwindColors.border[100],
  },
  retryButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: tailwindColors.info[500],
  },
});
