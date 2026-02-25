import type { Keyplan, Pin } from "@/api/keyplans";
import ConstructionMap from "@/components/ConstructionMap";
import LoadingIndicator from "@/components/LoadingIndicator";
import SafeAreaViewWrapper from "@/components/SafeAreaViewWrapper";
import { Box } from "@/components/ui/box";
import { Button, ButtonText } from "@/components/ui/button";
import { Center } from "@/components/ui/center";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { Skeleton } from "@/components/ui/skeleton";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { Colors } from "@/constants/Colors";
import useGetKeyplan from "@/hooks/react-query/useGetKeyplan";
import { Ionicons } from "@expo/vector-icons";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Dimensions, Modal, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
type PinWithMiscellaneous = Pin & { miscellaneous?: Record<string, unknown> };
type PinMapModalProps =
  | {
      mode: "view";
      visible: boolean;
      pin: Pin;
      onClose: () => void;
    }
  | {
      mode: "edit";
      visible: boolean;
      keyplan: Keyplan;
      pin?: Pin; // Optional for edit mode (if editing existing pin)
      onClose: () => void;
      onConfirm: (pin: Pin) => void;
    };

const PinMapModal = (props: PinMapModalProps) => {
  const { mode, visible, onClose } = props;
  const { t } = useTranslation("project");
  const insets = useSafeAreaInsets();
  const prePinRef = useRef<Pin | undefined>(undefined);
  const window = Dimensions.get("window");

  // For view mode: get keyplan from pin
  const { data: keyplansData, isLoading: isLoadingKeyplans } = useGetKeyplan();
  const keyplanForView =
    mode === "view"
      ? keyplansData?.keyplans.find((k) => k.id === props.pin.keyplan_id)
      : undefined;

  // For edit mode: use provided keyplan
  const keyplan = mode === "edit" ? props.keyplan : keyplanForView;
  const isLoading = mode === "view" ? isLoadingKeyplans : false;

  const handleConfirm = () => {
    if (mode === "edit" && prePinRef.current) {
      props.onConfirm({
        ...prePinRef.current,
        keyplan_id: props.keyplan.id,
      });
    }
    prePinRef.current = undefined;
    onClose();
  };
  const handleCancel = () => {
    prePinRef.current = undefined;
    onClose();
  };

  if (!keyplan && !isLoading) {
    return null;
  }
  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={mode === "edit" ? handleCancel : onClose}
      transparent={true}
    >
      <View
        className="flex-1 justify-end"
        style={{
          backgroundColor: "rgba(0, 0, 0, 0.3)",
          width: window.width,
          height: window.height,
        }}
      >
        <SafeAreaViewWrapper
          style={{
            backgroundColor: "#FFFFFF",
            height: "60%",
            width: "100%",
            borderTopLeftRadius: 10,
            borderTopRightRadius: 10,
            overflow: "hidden",
          }}
        >
          <VStack className="flex-1">
            {/* Header */}
            <Box className="px-6 pt-4 pb-3 bg-white">
              <View className="flex-row items-start justify-between">
                <VStack className="flex-1 pr-4">
                  {mode === "view" ? (
                    <>
                      <Text className="text-black font-bold text-xl mb-1">
                        {t("takePhoto.imageLocation") || "Image Location"}
                      </Text>
                      <Skeleton isLoaded={!isLoading}>
                        <Text
                          numberOfLines={1}
                          className="text-typography-600 text-base"
                        >
                          {keyplan?.miscellaneous?.filename || ""}
                        </Text>
                      </Skeleton>
                    </>
                  ) : (
                    <>
                      <Heading>
                        {t("takePhoto.imageLocation") || "Image Location"}
                      </Heading>
                      <Text numberOfLines={1}>
                        {`${keyplan?.miscellaneous?.filename || ""} - Level ${keyplan?.level || ""}`}
                      </Text>
                    </>
                  )}
                </VStack>
                <TouchableOpacity
                  onPress={mode === "edit" ? handleCancel : onClose}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  className="pt-1"
                >
                  <Ionicons
                    name="close"
                    size={24}
                    color={Colors.tailwind.typography[0]}
                  />
                </TouchableOpacity>
              </View>
            </Box>

            {/* Content */}
            {isLoading ? (
              <Center className="flex-1">
                <LoadingIndicator hideOverlay />
              </Center>
            ) : (
              <Box className="flex-1 px-6">
                <Box className="h-full w-full justify-center">
                  {mode === "view" ? (
                    <ConstructionMap
                      url={keyplan?.presigned_url}
                      pins={[
                        {
                          // take the miscellaneous (x, y) from the pin and merge it with the pin
                          ...((props.pin as PinWithMiscellaneous)
                            .miscellaneous || {}),
                          ...props.pin,
                        },
                      ]}
                    />
                  ) : (
                    <ConstructionMap
                      key={keyplan?.presigned_url}
                      url={keyplan?.presigned_url}
                      onNewPinPress={(pin) => {
                        prePinRef.current = {
                          ...pin,
                          keyplan_id: props.keyplan.id,
                        };
                      }}
                    />
                  )}
                </Box>
              </Box>
            )}

            {/* Footer - Only show for edit mode */}
            {mode === "edit" && (
              <Box
                className="px-6 pt-4 bg-white"
                style={{ paddingBottom: insets.bottom }}
              >
                <HStack className="w-full flex gap-4">
                  <Button
                    className="flex-1 bg-secondary-300 color-typography-800"
                    onPress={handleCancel}
                  >
                    <ButtonText>{t("cancel") || "Cancel"}</ButtonText>
                  </Button>
                  <Button
                    className="flex-1 bg-info-500"
                    onPress={handleConfirm}
                  >
                    <ButtonText className="color-white">
                      {t("confirm") || "Confirm"}
                    </ButtonText>
                  </Button>
                </HStack>
              </Box>
            )}
          </VStack>
        </SafeAreaViewWrapper>
      </View>
    </Modal>
  );
};

export default PinMapModal;
