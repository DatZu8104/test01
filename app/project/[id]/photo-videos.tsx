// 1. React and React Native
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FlatList } from "react-native";
import { Platform, TouchableOpacity } from "react-native";

// 2. Third-party libraries
import BottomSheet, { BottomSheetFlatList } from "@gorhom/bottom-sheet";
import type { BottomSheetMethods } from "@gorhom/bottom-sheet/lib/typescript/types";
import { format } from "date-fns";
import { Image } from "expo-image";
import { X } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRecoilValue } from "recoil";

// 3. Local imports (using @/ alias)
import Logger from "@/api/Logger";
import type { Pin } from "@/api/keyplans";
import AsyncImage from "@/components/AsyncImage";
import ConstructionMap from "@/components/ConstructionMap";
import CustomImagePreviewModal from "@/components/CustomImagePreviewModal";
import KeyplanSelectionModal from "@/components/KeyplanSelectionModal";
import TaskFormBottomSheet from "@/components/TaskFormBottomSheet";
import EllipsisSVG from "@/components/svg/Ellipsis";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import useGetKeyplan from "@/hooks/react-query/useGetKeyplan";
import { useGetPinsByKeyplan } from "@/hooks/react-query/usePinQuery";
import useGetUsers, { type User } from "@/hooks/useGetUsers";
import { projectState } from "@/recoil/projectState";
import { filterPinById } from "@/utils/pin";

// 4. Type imports
import type { Keyplan } from "@/api/keyplans";
import { useFocusEffect } from "expo-router";

const background25Color =
  require("@/tailwind.config").theme.extend.colors.background["25"];

type UserNameById = Readonly<Record<string, string>>;

const createUserNameByIdMap = (
  users: User[] | null | undefined,
): UserNameById =>
  (users ?? []).reduce<Record<string, string>>((acc, user) => {
    const name =
      user.display_name ||
      user.sendbirdUser?.nickname ||
      user.id ||
      user.user_uuid;
    if (user.user_uuid) acc[user.user_uuid] = name;
    if (user.id) acc[user.id] = name;
    return acc;
  }, {});

const PhotoAndVideosScreen = () => {
  const { t } = useTranslation("project");
  const safeAreaInsets = useSafeAreaInsets();
  const scrollViewRef = useRef<FlatList>();
  const project = useRecoilValue(projectState);
  const { users: projectUsers } = useGetUsers(project?.jiraProjectId || "");
  const [selectedPinId, setSelectedPinId] = useState<number>(-1);
  const [activeKeyPlan, setActiveKeyPlan] = useState<Keyplan>();
  const bottomSheetRef = useRef<BottomSheetMethods>({} as any);
  const { data, isLoading, refetch } = useGetKeyplan();
  const { data: pins } = useGetPinsByKeyplan(activeKeyPlan?.id);
  const [selectedImagePin, setSelectedImagePin] = useState<Pin | null>(null);

  const keyplans = (data?.keyplans || []).filter(
    ({ project_id: projectId }) => projectId === project?.jiraProjectId,
  );

  useFocusEffect(
    useCallback(() => {
      refetch()
        .then((result) => {
          const newKeyplans = (result.data?.keyplans || []).filter(
            ({ project_id: projectId }) => projectId === project?.jiraProjectId,
          );

          // Check if current activeKeyPlan still exists in new data
          if (activeKeyPlan?.id) {
            const keyplanExists = newKeyplans.some(
              (keyplan) => keyplan.id === activeKeyPlan.id,
            );
            if (!keyplanExists && newKeyplans.length > 0) {
              setActiveKeyPlan(newKeyplans[0]);
            }
          }
        })
        .catch((error) => {
          Logger.error("Failed to refetch keyplans", error);
        });
    }, [refetch, activeKeyPlan?.id, project?.jiraProjectId]),
  );

  const coordinates = pins.map((pin: any) => ({
    ...pin.miscellaneous,
    id: pin.id,
    type: pin?.presigned_url ? "image" : "task",
    photo_created_by: pin?.photo_created_by,
    created_at: pin?.created_at,
    updated_at: pin?.updated_at,
    presigned_url: pin?.presigned_url,
    thumbnail_url: pin?.thumbnail_url,
    taskId: pin?.task_id || pin?.taskId,
  }));
  const [showSelectPlan, setShowSelectPlan] = useState(false);
  useEffect(() => {
    if (!activeKeyPlan && keyplans.length > 0) {
      setActiveKeyPlan(keyplans[0]);
    }
  }, [activeKeyPlan, keyplans]);

  // Get selected pin for header
  const selectedPin = pins.find((pin) => pin.id === selectedPinId);
  const selectedPinType = coordinates.find(
    (coord) => coord.id === selectedPinId,
  )?.type;
  const selectedPinTaskId = coordinates.find(
    (coord) => coord.id === selectedPinId,
  )?.taskId;

  const userNameById = useMemo<UserNameById>(
    () => createUserNameByIdMap(projectUsers),
    [projectUsers],
  );

  const selectedPinCreatorName = useMemo<string>(() => {
    const createdBy = selectedPin?.photo_created_by;
    if (!createdBy) return t("imagePreview.unknownSender");
    return userNameById[createdBy] ?? createdBy;
  }, [selectedPin?.photo_created_by, t, userNameById]);

  useEffect(() => {
    const PIN_VISIBLE_PER_ROW = 1;
    const pinIndex = pins.findIndex((pin) => pin.id === selectedPinId);
    const ROW_HEIGHT = 150;

    requestAnimationFrame(() => {
      if (pinIndex !== -1) {
        scrollViewRef.current?.scrollToOffset({
          offset: Math.floor(pinIndex / PIN_VISIBLE_PER_ROW) * ROW_HEIGHT,
        });
      }
    });
  }, [selectedPinId, pins]);

  return (
    <>
      <Box className="flex flex-1 bg-white">
        <Box className="flex-1 pt-2 relative flex-row justify-center" key={1}>
          {!isLoading && (
            <>
              <ConstructionMap
                onPinPress={(pinId: number) => {
                  setSelectedPinId(pinId);
                }}
                url={activeKeyPlan?.presigned_url}
                key={activeKeyPlan?.presigned_url}
                pins={coordinates}
                selectedPinId={selectedPinId}
              />

              <Box
                className="flex-row items-center gap-2 absolute rounded-full bg-[#F2F1F1] border border-[#D3D3D3] py-2 px-2 mt-8 max-w-[90%]"
                style={{
                  // iOS Shadow
                  shadowColor: "#000000",
                  shadowOffset: { width: 0, height: 0 },
                  shadowOpacity: 0.2,
                  shadowRadius: 3,
                  // Android Shadow
                  elevation: 8,
                }}
              >
                <Text
                  className="text-base font-normal font-geist text-black flex-1 flex-shrink min-w-0 ml-1"
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  style={{ lineHeight: 16, includeFontPadding: false }}
                >
                  {activeKeyPlan?.miscellaneous?.filename}
                </Text>
                <TouchableOpacity
                  className="flex-shrink-0"
                  onPress={() => {
                    setSelectedPinId(-1);
                    setShowSelectPlan(true);
                  }}
                >
                  <EllipsisSVG />
                </TouchableOpacity>
              </Box>
            </>
          )}
        </Box>
        <Box className="h-12" />
        {selectedPinId !== -1 && (
          <BottomSheet
            style={{
              borderWidth: 1,
              borderColor: "#D3D3D3",
              borderRadius: 16,
              shadowColor: "#000",
              shadowOffset: {
                width: 0,
                height: 8,
              },
              shadowOpacity: 0.44,
              shadowRadius: 10.32,
              elevation: 16,
            }}
            topInset={safeAreaInsets.top}
            // Android has bottom bar
            bottomInset={Platform.OS === "android" ? safeAreaInsets.bottom : 0}
            snapPoints={[200, "90%"]}
            index={0}
            ref={bottomSheetRef}
            // Disable drag on content to resize because it will conflict with PagerView
            enableContentPanningGesture={selectedPinType !== "task"}
            enableDynamicSizing={false}
            handleIndicatorStyle={{
              backgroundColor: background25Color,
              width: 36,
              height: 5,
            }}
            handleStyle={{
              height: 28,
              padding: 0,
              justifyContent: "center",
            }}
          >
            {selectedPinType === "task" && selectedPinTaskId ? (
              <TaskFormBottomSheet
                taskId={selectedPinTaskId}
                onClose={() => setSelectedPinId(-1)}
              />
            ) : (
              <BottomSheetFlatList
                ref={scrollViewRef as any}
                data={filterPinById(pins || [], selectedPinId)}
                keyExtractor={(pin) =>
                  pin.id?.toString?.() ?? Math.random().toString()
                }
                numColumns={1}
                horizontal={false}
                style={{ flex: 1 }}
                showsVerticalScrollIndicator={false}
                // For image pins, do not allow inner content scrolling
                scrollEnabled={false}
                ListHeaderComponent={
                  selectedPin ? (
                    <Box className="pb-2 px-[20px]">
                      <HStack className="items-center justify-between">
                        <HStack className="items-center gap-3 flex-1 mr-2">
                          <Image
                            source={require("@/assets/images/user.svg")}
                            style={{ width: 22, height: 22 }}
                          />
                          <HStack className="items-center gap-2 flex-1">
                            <Text
                              className="font-bold text-xl color-typography-800 flex-1"
                              numberOfLines={1}
                              ellipsizeMode="tail"
                            >
                              {selectedPinCreatorName}
                            </Text>
                            {selectedPin.updated_at && (
                              <Text
                                className="text-base color-typography-500 flex-shrink-0"
                                numberOfLines={1}
                              >
                                (
                                {format(
                                  new Date(selectedPin.updated_at),
                                  "d MMM, yyyy",
                                )}
                                )
                              </Text>
                            )}
                          </HStack>
                        </HStack>
                        <TouchableOpacity
                          onPress={() => setSelectedPinId(-1)}
                          className="size-[30px] rounded-full bg-gray-100 items-center justify-center flex-shrink-0"
                        >
                          <X size={18} color="#525252" strokeWidth={3} />
                        </TouchableOpacity>
                      </HStack>
                    </Box>
                  ) : null
                }
                renderItem={({ item: pin }) => (
                  <Box
                    className="flex-1 aspect-square w-full mt-4 px-[20px]"
                    // _extra={{ className: "col-span-1" }}
                  >
                    <TouchableOpacity
                      className="w-full h-full rounded-t-xl overflow-hidden"
                      key={pin.id}
                      onPress={() => setSelectedImagePin(pin)}
                    >
                      <AsyncImage
                        className="w-full h-full object-cover "
                        source={{ uri: pin.presigned_url }}
                        fullSize
                        resizeMode="cover"
                      />
                    </TouchableOpacity>
                  </Box>
                )}
                contentContainerStyle={{
                  flexGrow: 1,
                }}
              />
            )}
          </BottomSheet>
        )}
      </Box>
      {selectedImagePin && (
        <CustomImagePreviewModal
          imageUri={selectedImagePin.presigned_url}
          senderName={
            selectedImagePin.photo_created_by
              ? userNameById[selectedImagePin.photo_created_by] ||
                selectedImagePin.photo_created_by
              : undefined
          }
          timestamp={selectedImagePin.updated_at || selectedImagePin.created_at}
          pin={selectedImagePin}
          onClose={() => setSelectedImagePin(null)}
          showPinButton={true}
        />
      )}
      {showSelectPlan && (
        <KeyplanSelectionModal
          visible={showSelectPlan}
          onClose={() => setShowSelectPlan(false)}
          onSelectKeyplan={(keyplan) => {
            setActiveKeyPlan(keyplan);
            setShowSelectPlan(false);
          }}
        />
      )}
    </>
  );
};

export default PhotoAndVideosScreen;
